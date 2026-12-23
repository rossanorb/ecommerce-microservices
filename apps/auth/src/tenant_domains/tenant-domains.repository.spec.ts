import type { Repository } from 'typeorm';
import { TenantDomains } from '../../entity';
import { TenantDomainRepository } from './tenant-domains.repository';

describe('TenantDomainRepository', () => {
  const findOneBy = vi.fn();
  const repo = { findOneBy } as unknown as Repository<TenantDomains>;

  beforeEach(() => {
    findOneBy.mockReset();
  });

  it('finds a tenant domain using its normalized value', async () => {
    const tenantDomain = { tenantId: 'tenant-1', domain: 'example.com' };
    findOneBy.mockResolvedValue(tenantDomain);

    const repository = new TenantDomainRepository(repo);

    await expect(
      repository.findTenantByDomain('  Example.COM.  '),
    ).resolves.toBe(tenantDomain);
    expect(findOneBy).toHaveBeenCalledWith({ domain: 'example.com' });
  });
});
