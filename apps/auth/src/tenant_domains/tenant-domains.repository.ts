import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FieldNormalizer } from '../../../../shared/normalization/field-normalizer';
import { TenantDomains } from '../../entity';

@Injectable()
export class TenantDomainRepository {
  constructor(
    @InjectRepository(TenantDomains)
    private readonly repo: Repository<TenantDomains>,
  ) {}

  async findTenantByDomain(domain: string): Promise<TenantDomains | null> {
    const domainNormalized = FieldNormalizer.normalizeDomain(domain);
    console.log(`Localizando Tenant Domains com domain: ${domainNormalized}`);
    return await this.repo.findOneBy({
      domain: domainNormalized,
    });
  }
}
