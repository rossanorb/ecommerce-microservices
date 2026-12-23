import { QueryFailedError } from 'typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import Identities from '../../entity/Identities';
import { UserStatus } from '../../entity/user-status.enum';
import { IdentitySaveFailedException } from './identity.exceptions';
import { IdentityRepository } from './identity.repository';

describe('IdentityRepository', () => {
  const findOneBy = vi.fn();
  const execute = vi.fn();
  const orIgnore = vi.fn();
  const values = vi.fn();
  const into = vi.fn();
  const insert = vi.fn();
  const createQueryBuilder = vi.fn();
  const repo = {
    findOneBy,
    createQueryBuilder,
  } as unknown as Repository<Identities>;
  const cipher = new FieldCipher(Buffer.alloc(32, 1));
  const hasher = new FieldHasher(Buffer.alloc(32, 2));
  const input = { email: 'jane@example.com' };

  beforeEach(() => {
    findOneBy.mockReset();
    execute.mockReset();
    orIgnore.mockReset();
    values.mockReset();
    into.mockReset();
    insert.mockReset();
    createQueryBuilder.mockReset();

    const builder = { into, values, orIgnore, execute };
    insert.mockReturnValue(builder);
    into.mockReturnValue(builder);
    values.mockReturnValue(builder);
    orIgnore.mockReturnValue(builder);
    execute.mockResolvedValue({ identifiers: [], generatedMaps: [], raw: [] });
    createQueryBuilder.mockReturnValue({ insert });
  });

  it('finds an identity by uuid', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    findOneBy.mockResolvedValue(identity);

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.findByUuid('identity-1')).resolves.toBe(identity);
    expect(findOneBy).toHaveBeenCalledWith({ uuid: 'identity-1' });
  });

  it('finds an identity by uuid hash', async () => {
    const identity = { uuidHash: 'hash-1' } as Identities;
    findOneBy.mockResolvedValue(identity);

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.findByUuidHash('hash-1')).resolves.toBe(identity);
    expect(findOneBy).toHaveBeenCalledWith({ uuidHash: 'hash-1' });
  });

  it('uses the transaction manager when looking up by uuid hash', async () => {
    const identity = { uuidHash: 'hash-1' } as Identities;
    const managerFindOneBy = vi.fn().mockResolvedValue(identity);
    const getRepository = vi
      .fn()
      .mockReturnValue({ findOneBy: managerFindOneBy });
    const manager = { getRepository } as unknown as EntityManager;

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.findByUuidHash('hash-1', manager)).resolves.toBe(
      identity,
    );
    expect(getRepository).toHaveBeenCalledWith(Identities);
    expect(managerFindOneBy).toHaveBeenCalledWith({ uuidHash: 'hash-1' });
    expect(findOneBy).not.toHaveBeenCalled();
  });

  it('uses the transaction manager when one is provided', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const managerFindOneBy = vi.fn().mockResolvedValue(identity);
    const getRepository = vi
      .fn()
      .mockReturnValue({ findOneBy: managerFindOneBy });
    const manager = { getRepository } as unknown as EntityManager;

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.findByUuid('identity-1', manager)).resolves.toBe(
      identity,
    );
    expect(getRepository).toHaveBeenCalledWith(Identities);
    expect(managerFindOneBy).toHaveBeenCalledWith({ uuid: 'identity-1' });
    expect(findOneBy).not.toHaveBeenCalled();
  });

  it('inserts a pending identity keyed only by the email hash and returns the persisted row', async () => {
    const uuidHash = hasher.hashEmail(input.email);
    const persisted = { uuid: 'identity-1', uuidHash } as Identities;
    findOneBy.mockResolvedValue(persisted);

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.create(input)).resolves.toBe(persisted);

    const inserted = values.mock.calls[0][0] as Identities;
    expect(inserted.uuidHash).toBe(uuidHash);
    expect(inserted.uuidHash).toBe(hasher.hashEmail(input.email));
    expect(inserted.status).toBe(UserStatus.PENDING_VERIFICATION);
    expect(inserted.uuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(inserted.uuidEncrypted).not.toContain(inserted.uuid);
    expect(cipher.decrypt(inserted.uuidEncrypted!)).toBe(inserted.uuid);
    expect(inserted.uuidHash).not.toContain(input.email);
    expect(orIgnore).toHaveBeenCalled();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(findOneBy).toHaveBeenCalledWith({ uuidHash });
  });

  it('throws IdentitySaveFailedException when the persisted row cannot be read back', async () => {
    findOneBy.mockResolvedValue(null);

    const repository = new IdentityRepository(repo, cipher, hasher);

    await expect(repository.create(input)).rejects.toBeInstanceOf(
      IdentitySaveFailedException,
    );
  });

  it('throws IdentitySaveFailedException when the insert fails', async () => {
    const driverError = new QueryFailedError(
      'INSERT INTO identities',
      [],
      new Error('connection terminated'),
    );
    execute.mockRejectedValue(driverError);

    const repository = new IdentityRepository(repo, cipher, hasher);

    const error = await repository.create(input).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(IdentitySaveFailedException);
    expect((error as Error).cause).toBe(driverError);
  });
});
