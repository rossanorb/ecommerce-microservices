import * as bcrypt from 'bcrypt';
import type { DataSource, EntityManager } from 'typeorm';
import type { Outbox } from '@nestjs/outbox';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import type Identities from '../../entity/Identities';
import type TenantUsers from '../../entity/tenant-users';
import { UserStatus } from '../../entity/user-status.enum';
import type { UserService } from '../tenant_user/user.service';
import { TenantUserAlreadyExistsException } from '../tenant_user/user.exceptions';
import type { IdentityRepository } from './identity.repository';
import {
  ACTIVATION_REQUESTED_TOPIC,
  IdentityService,
  type ActivationRequestedPayload,
} from './identity.service';

describe('IdentityService', () => {
  const hasher = new FieldHasher(Buffer.alloc(32, 2));
  const cipher = new FieldCipher(Buffer.alloc(32, 1));
  const manager = {} as EntityManager;
  const transaction = vi.fn();
  const dataSource = { transaction } as unknown as DataSource;
  const findByTenantIdAndEmail = vi.fn();
  const createUser = vi.fn();
  const updateActionTokenHash = vi.fn();
  const userService = {
    findByTenantIdAndEmail,
    create: createUser,
    updateActionTokenHash,
  } as unknown as UserService;
  const add = vi.fn();
  const notify = vi.fn();
  const outbox = { add, notify } as unknown as Outbox<EntityManager>;

  beforeEach(() => {
    transaction.mockReset();
    transaction.mockImplementation(
      async (work: (entityManager: EntityManager) => Promise<void>) =>
        await work(manager),
    );
    findByTenantIdAndEmail.mockReset();
    findByTenantIdAndEmail.mockResolvedValue(null);
    createUser.mockReset();
    updateActionTokenHash.mockReset();
    updateActionTokenHash.mockResolvedValue(undefined);
    add.mockReset();
    add.mockResolvedValue({ id: 'message-1' });
    notify.mockReset();
  });

  it('delegates the lookup to the repository', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const findByUuid = vi.fn().mockResolvedValue(identity);
    const service = new IdentityService(
      { findByUuid } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );

    await expect(service.findByUuid('identity-1')).resolves.toBe(identity);
    expect(findByUuid).toHaveBeenCalledWith('identity-1');
  });

  it('reuses an existing identity looked up by the normalized email hash', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const findByUuidHash = vi.fn().mockResolvedValue(identity);
    const create = vi.fn();
    const service = new IdentityService(
      { findByUuidHash, create } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );

    await expect(
      service.create({ email: ' Jane.Doe@Example.com ' }),
    ).resolves.toBe(identity);
    expect(findByUuidHash).toHaveBeenCalledWith(
      hasher.hashEmail('jane.doe@example.com'),
      undefined,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('creates an identity with the normalized email when none exists', async () => {
    const saved = { uuid: 'identity-1' } as Identities;
    const findByUuidHash = vi.fn().mockResolvedValue(null);
    const create = vi.fn().mockResolvedValue(saved);
    const service = new IdentityService(
      { findByUuidHash, create } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );

    await expect(
      service.create({ email: ' Jane.Doe@Example.com ' }, manager),
    ).resolves.toBe(saved);
    expect(findByUuidHash).toHaveBeenCalledWith(
      hasher.hashEmail('jane.doe@example.com'),
      manager,
    );
    expect(create).toHaveBeenCalledWith(
      { email: 'jane.doe@example.com' },
      manager,
    );
  });

  it('does not create a tenant user or outbox message when the tenant email already exists', async () => {
    const identityCreate = vi.fn();
    const service = new IdentityService(
      {
        findByUuidHash: vi.fn(),
        create: identityCreate,
      } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );
    findByTenantIdAndEmail.mockResolvedValue({ id: 'tenant-user-1' });

    await expect(
      service.register({
        tenantId: 'tenant-1',
        email: 'jane@example.com',
        password: 'secret',
        domain: 'shop.example.com',
      }),
    ).rejects.toBeInstanceOf(TenantUserAlreadyExistsException);

    expect(findByTenantIdAndEmail).toHaveBeenCalledWith(
      'tenant-1',
      'jane@example.com',
      manager,
    );
    expect(identityCreate).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('creates pending tenant user and enqueues encrypted activation token in the same transaction', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const tenantUser = { id: 'tenant-user-1' } as TenantUsers;
    const findByUuidHash = vi.fn().mockResolvedValue(null);
    const identityCreate = vi.fn().mockResolvedValue(identity);
    createUser.mockResolvedValue(tenantUser);
    const service = new IdentityService(
      {
        findByUuidHash,
        create: identityCreate,
      } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );

    await service.register({
      tenantId: 'tenant-1',
      email: ' Jane.Doe@Example.com ',
      password: 'my password',
      domain: 'shop.example.com',
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(findByTenantIdAndEmail).toHaveBeenCalledWith(
      'tenant-1',
      'jane.doe@example.com',
      manager,
    );
    expect(findByUuidHash).toHaveBeenCalledWith(
      hasher.hashEmail('jane.doe@example.com'),
      manager,
    );
    expect(identityCreate).toHaveBeenCalledWith(
      { email: 'jane.doe@example.com' },
      manager,
    );
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        identityUuid: 'identity-1',
        email: ' Jane.Doe@Example.com ',
        emailNormalized: 'jane.doe@example.com',
        fullName: null,
        status: UserStatus.PENDING_VERIFICATION,
        passwordHash: expect.any(String),
        actionTokenHash: expect.any(String),
      }),
      manager,
    );

    const userInput = createUser.mock.calls[0][0] as {
      passwordHash: string;
      actionTokenHash: string;
    };
    expect(userInput.passwordHash).not.toBe('my password');
    await expect(
      bcrypt.compare('my password', userInput.passwordHash),
    ).resolves.toBe(true);

    expect(add).toHaveBeenCalledTimes(1);
    const [tx, message] = add.mock.calls[0] as [
      EntityManager,
      { topic: string; key: string; payload: ActivationRequestedPayload },
    ];
    expect(tx).toBe(manager);
    expect(message.topic).toBe(ACTIVATION_REQUESTED_TOPIC);
    expect(message.key).toBe('tenant-user-1');
    expect(message.payload).toEqual({
      tenantUserId: 'tenant-user-1',
      email: 'jane.doe@example.com',
      domain: 'shop.example.com',
      tokenEncrypted: expect.any(String),
    });
    expect(message.payload.tokenEncrypted).not.toContain('?');
    const token = cipher.decrypt(message.payload.tokenEncrypted);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(userInput.actionTokenHash).toBe(hasher.hashActionToken(token));
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('resends activation with a fresh token without creating or changing other user data', async () => {
    const identityCreate = vi.fn();
    const service = new IdentityService(
      {
        findByUuidHash: vi.fn(),
        create: identityCreate,
      } as unknown as IdentityRepository,
      hasher,
      cipher,
      dataSource,
      userService,
      outbox,
    );

    await service.resendActivation({
      tenantUserId: 'tenant-user-1',
      email: ' Jane.Doe@Example.com ',
      domain: 'shop.example.com',
    });
    await service.resendActivation({
      tenantUserId: 'tenant-user-1',
      email: ' Jane.Doe@Example.com ',
      domain: 'shop.example.com',
    });

    expect(transaction).toHaveBeenCalledTimes(2);
    expect(identityCreate).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
    expect(findByTenantIdAndEmail).not.toHaveBeenCalled();
    expect(updateActionTokenHash).toHaveBeenCalledTimes(2);
    expect(updateActionTokenHash).toHaveBeenNthCalledWith(
      1,
      'tenant-user-1',
      expect.any(String),
      manager,
    );
    expect(updateActionTokenHash).toHaveBeenNthCalledWith(
      2,
      'tenant-user-1',
      expect.any(String),
      manager,
    );

    const firstStoredHash = updateActionTokenHash.mock.calls[0][1] as string;
    const secondStoredHash = updateActionTokenHash.mock.calls[1][1] as string;
    expect(firstStoredHash).not.toBe(secondStoredHash);

    expect(add).toHaveBeenCalledTimes(2);
    const firstMessage = add.mock.calls[0][1] as {
      topic: string;
      key: string;
      payload: ActivationRequestedPayload;
    };
    const secondMessage = add.mock.calls[1][1] as {
      topic: string;
      key: string;
      payload: ActivationRequestedPayload;
    };
    expect(firstMessage.topic).toBe(ACTIVATION_REQUESTED_TOPIC);
    expect(firstMessage.key).toBe('tenant-user-1');
    expect(firstMessage.payload).toEqual({
      tenantUserId: 'tenant-user-1',
      email: 'jane.doe@example.com',
      domain: 'shop.example.com',
      tokenEncrypted: expect.any(String),
    });
    const firstToken = cipher.decrypt(firstMessage.payload.tokenEncrypted);
    const secondToken = cipher.decrypt(secondMessage.payload.tokenEncrypted);
    expect(firstToken).not.toBe(secondToken);
    expect(firstStoredHash).toBe(hasher.hashActionToken(firstToken));
    expect(secondStoredHash).toBe(hasher.hashActionToken(secondToken));
    expect(notify).toHaveBeenCalledTimes(2);
  });
});
