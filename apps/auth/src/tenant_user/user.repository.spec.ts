import { QueryFailedError } from 'typeorm';
import type { EntityManager, Repository } from 'typeorm';
import TenantUsers from '../../entity/tenant-users';
import {
  TenantUserAlreadyExistsException,
  TenantUserPersistenceException,
} from './user.exceptions';
import { UserRepository, type CreateTenantUser } from './user.repository';

describe('UserRepository', () => {
  const findOneBy = vi.fn();
  const save = vi.fn();
  const repo = { findOneBy, save } as unknown as Repository<TenantUsers>;
  const input: CreateTenantUser = {
    tenantId: 'tenant-1',
    identityUuid: 'identity-1',
    email: 'Jane.Doe@Example.com',
    emailNormalized: 'jane.doe@example.com',
    passwordHash: 'hash',
    fullName: null,
    status: 'pending_verification',
    actionTokenHash: 'token-hash',
  };

  beforeEach(() => {
    findOneBy.mockReset();
    save.mockReset();
  });

  it('looks up by tenant and normalized email', async () => {
    const tenantUser = { id: 'tenant-user-1' } as TenantUsers;
    findOneBy.mockResolvedValue(tenantUser);
    const repository = new UserRepository(repo);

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
    const repository = new UserRepository(repo);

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
        status: 'pending_verification',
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
    const repository = new UserRepository(repo);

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
    const repository = new UserRepository(repo);

    const error = await repository.create(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TenantUserAlreadyExistsException);
    expect((error as Error).cause).toBeInstanceOf(QueryFailedError);
  });

  it('maps other persistence errors to TenantUserPersistenceException', async () => {
    const driverError = new Error('connection terminated');
    save.mockRejectedValue(driverError);
    const repository = new UserRepository(repo);

    const error = await repository.create(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TenantUserPersistenceException);
    expect(error).not.toBeInstanceOf(TenantUserAlreadyExistsException);
    expect((error as Error).cause).toBe(driverError);
  });
});
