import type Identities from '../../entity/Identities';
import type { IdentityRepository } from './identity.repository';
import { IdentityService } from './identity.service';

describe('IdentityService', () => {
  it('delegates the lookup to the repository', async () => {
    const identity = { uuid: 'identity-1' } as Identities;
    const findByUuid = vi.fn().mockResolvedValue(identity);
    const service = new IdentityService({
      findByUuid,
    } as unknown as IdentityRepository);

    await expect(service.findByUuid('identity-1')).resolves.toBe(identity);
    expect(findByUuid).toHaveBeenCalledWith('identity-1');
  });
});
