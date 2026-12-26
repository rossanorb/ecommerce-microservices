import { QueryFailedError } from 'typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import Identities from '../../entity/Identities';
import TenantUsers from '../../entity/tenant-users';
import { UserStatus } from '../../entity/user-status.enum';
import {
  TenantUserAlreadyExistsException,
  TenantUserPersistenceException,
} from './user.exceptions';
import { UserRepository, type CreateTenantUser } from './user.repository';

describe('UserRepository', () => {
  const hasher = new FieldHasher(Buffer.alloc(32, 2));
  const findOneBy = vi.fn();
  const save = vi.fn();
  const update = vi.fn();
  const repo = {
    findOneBy,
    save,
    update,
  } as unknown as Repository<TenantUsers>;
  const input: CreateTenantUser = {
    tenantId: 'tenant-1',
    identityUuid: 'identity-1',
    email: 'Jane.Doe@Example.com',
    emailNormalized: 'jane.doe@example.com',
    passwordHash: 'hash',
    fullName: null,
    status: UserStatus.PENDING_VERIFICATION,
    actionTokenHash: 'token-hash',
  };

  beforeEach(() => {
    findOneBy.mockReset();
    save.mockReset();
    update.mockReset();
  });

  it('looks up by tenant and normalized email', async () => {
    const tenantUser = { id: 'tenant-user-1' } as TenantUsers;
    findOneBy.mockResolvedValue(tenantUser);
    const repository = new UserRepository(repo, hasher);

    await expect(
      repository.findByTenantIdAndEmail('tenant-1', ' Jane.Doe@Example.com '),
    ).resolves.toBe(tenantUser);
    expect(findOneBy).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      emailNormalized: 'jane.doe@example.com',
    });
  });

  it('persists the pending tenant user with all fields', async () => {
    save.mockImplementation(async (entity: TenantUsers) => {
      entity.id = 'tenant-user-1';
      return entity;
    });
    const repository = new UserRepository(repo, hasher);

    const result = await repository.create(input);

    expect(save).toHaveBeenCalledTimes(1);
    expect(result).toEqual(
      expect.objectContaining({
        id: 'tenant-user-1',
        tenantId: 'tenant-1',
        identity_uuid: 'identity-1',
        email: 'Jane.Doe@Example.com',
        emailNormalized: 'jane.doe@example.com',
        passwordHash: 'hash',
        fullName: null,
        status: UserStatus.PENDING_VERIFICATION,
        actionTokenHash: 'token-hash',
        lastLoginAt: null,
      }),
    );
  });

  it('uses the transaction manager repository when provided', async () => {
    const managerSave = vi
      .fn()
      .mockImplementation(async (entity: TenantUsers) => {
        entity.id = 'tenant-user-1';
        return entity;
      });
    const getRepository = vi.fn().mockReturnValue({ save: managerSave });
    const manager = { getRepository } as unknown as EntityManager;
    const repository = new UserRepository(repo, hasher);

    await repository.create(input, manager);

    expect(getRepository).toHaveBeenCalledWith(TenantUsers);
    expect(managerSave).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('maps unique violations to TenantUserAlreadyExistsException', async () => {
    const driverError = Object.assign(new Error('duplicate key'), {
      code: '23505',
    });
    save.mockRejectedValue(
      new QueryFailedError('INSERT INTO tenant_users', [], driverError),
    );
    const repository = new UserRepository(repo, hasher);

    const error = await repository.create(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TenantUserAlreadyExistsException);
    expect((error as Error).cause).toBeInstanceOf(QueryFailedError);
  });

  it('maps other persistence errors to TenantUserPersistenceException', async () => {
    const driverError = new Error('connection terminated');
    save.mockRejectedValue(driverError);
    const repository = new UserRepository(repo, hasher);

    const error = await repository.create(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TenantUserPersistenceException);
    expect(error).not.toBeInstanceOf(TenantUserAlreadyExistsException);
    expect((error as Error).cause).toBe(driverError);
  });

  it('updates only the action token hash', async () => {
    update.mockResolvedValue({ affected: 1, raw: [], generatedMaps: [] });
    const repository = new UserRepository(repo, hasher);

    await repository.updateActionTokenHash('tenant-user-1', 'new-token-hash');

    expect(update).toHaveBeenCalledWith(
      { id: 'tenant-user-1' },
      { actionTokenHash: 'new-token-hash' },
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('uses the transaction manager to update the action token hash', async () => {
    const managerUpdate = vi
      .fn()
      .mockResolvedValue({ affected: 1, raw: [], generatedMaps: [] });
    const getRepository = vi.fn().mockReturnValue({ update: managerUpdate });
    const manager = { getRepository } as unknown as EntityManager;
    const repository = new UserRepository(repo, hasher);

    await repository.updateActionTokenHash(
      'tenant-user-1',
      'new-token-hash',
      manager,
    );

    expect(getRepository).toHaveBeenCalledWith(TenantUsers);
    expect(managerUpdate).toHaveBeenCalledWith(
      { id: 'tenant-user-1' },
      { actionTokenHash: 'new-token-hash' },
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('maps action token update errors to TenantUserPersistenceException', async () => {
    const driverError = new Error('connection terminated');
    update.mockRejectedValue(driverError);
    const repository = new UserRepository(repo, hasher);

    const error = await repository
      .updateActionTokenHash('tenant-user-1', 'new-token-hash')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TenantUserPersistenceException);
    expect((error as Error).cause).toBe(driverError);
  });

  describe('activeUser', () => {
    const token = 'activation-token';
    const identityRepo = { update: vi.fn() };
    const getRepository = vi.fn((entity: unknown) =>
      entity === Identities ? identityRepo : { findOneBy, update },
    );
    const transaction = vi.fn(
      async (work: (manager: EntityManager) => Promise<boolean>) =>
        await work({ getRepository } as unknown as EntityManager),
    );
    const repository = new UserRepository(
      {
        findOneBy,
        save,
        update,
        manager: { transaction },
      } as unknown as Repository<TenantUsers>,
      hasher,
    );

    beforeEach(() => {
      findOneBy.mockReset();
      update.mockReset();
      identityRepo.update.mockReset();
      getRepository.mockClear();
      transaction.mockClear();
      transaction.mockImplementation(
        async (work: (manager: EntityManager) => Promise<boolean>) =>
          await work({ getRepository } as unknown as EntityManager),
      );
    });

    it('activates the pending tenant user and identity when the token hash matches', async () => {
      findOneBy.mockResolvedValue({
        id: 'tenant-user-1',
        identity_uuid: 'identity-1',
      } as TenantUsers);
      update.mockResolvedValue({ affected: 1, raw: [], generatedMaps: [] });
      identityRepo.update.mockResolvedValue({
        affected: 1,
        raw: [],
        generatedMaps: [],
      });

      await expect(repository.activeUser(token)).resolves.toBe(true);

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(findOneBy).toHaveBeenCalledWith({
        actionTokenHash: hasher.hashActionToken(token),
        status: UserStatus.PENDING_VERIFICATION,
      });
      expect(update).toHaveBeenCalledWith(
        { id: 'tenant-user-1' },
        { status: UserStatus.ACTIVE, actionTokenHash: null },
      );
      expect(identityRepo.update).toHaveBeenCalledWith(
        { uuid: 'identity-1' },
        { status: UserStatus.ACTIVE },
      );
    });

    it('returns false without updates when no hash matches', async () => {
      findOneBy.mockResolvedValue(null);

      await expect(repository.activeUser(token)).resolves.toBe(false);

      expect(findOneBy).toHaveBeenCalledWith({
        actionTokenHash: hasher.hashActionToken(token),
        status: UserStatus.PENDING_VERIFICATION,
      });
      expect(update).not.toHaveBeenCalled();
      expect(identityRepo.update).not.toHaveBeenCalled();
    });

    it('maps activation persistence errors to TenantUserPersistenceException', async () => {
      const driverError = new Error('connection terminated');
      transaction.mockRejectedValue(driverError);

      const error = await repository.activeUser(token).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(TenantUserPersistenceException);
      expect((error as Error).cause).toBe(driverError);
    });
  });
});
