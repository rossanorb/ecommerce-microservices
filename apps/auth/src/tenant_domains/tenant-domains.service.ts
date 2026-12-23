import { Injectable } from '@nestjs/common';
import { TenantDomains } from '../../entity';
import { TenantDomainRepository } from './tenant-domains.repository';

@Injectable()
export class TenantDomainsService {
  constructor(private readonly tenantRepository: TenantDomainRepository) {}

  async findTenantByDomain(domain: string): Promise<TenantDomains | null> {
    return await this.tenantRepository.findTenantByDomain(domain);
  }
}
