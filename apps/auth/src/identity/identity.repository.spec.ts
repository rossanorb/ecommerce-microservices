import type { EntityManager, Repository } from 'typeorm';
import Identities from '../../entity/Identities';
import { IdentityRepository } from './identity.repository';

describe('IdentityRepository', () => {
  const findOneBy = vi.fn();
  const repo = { findOneBy } as unknown as Repository<Identities>;

  beforeEach(() => {
    findOneBy.mockReset();
  });

  it('finds an identity by uuid', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    findOneBy.mockResolvedValue(identity);

    const repository = new IdentityRepository(repo);

    await expect(repository.findByUuid('identity-1')).resolves.toBe(identity);
    expect(findOneBy).toHaveBeenCalledWith({ uuid: 'identity-1' });
  });

  it('uses the transaction manager when one is provided', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const managerFindOneBy = vi.fn().mockResolvedValue(identity);
    const getRepository = vi
      .fn()
      .mockReturnValue({ findOneBy: managerFindOneBy });
    const manager = { getRepository } as unknown as EntityManager;

    const repository = new IdentityRepository(repo);

    await expect(repository.findByUuid('identity-1', manager)).resolves.toBe(
      identity,
    );
    expect(getRepository).toHaveBeenCalledWith(Identities);
    expect(managerFindOneBy).toHaveBeenCalledWith({ uuid: 'identity-1' });
    expect(findOneBy).not.toHaveBeenCalled();
  });
});
