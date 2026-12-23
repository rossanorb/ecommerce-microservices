import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantDomains } from '../../entity';
import { TenantDomainRepository } from './tenant-domains.repository';
import { TenantDomainsService } from './tenant-domains.service';

@Module({
  imports: [TypeOrmModule.forFeature([TenantDomains])],
  providers: [TenantDomainsService, TenantDomainRepository],
  controllers: [],
  exports: [TenantDomainsService],
})
export class TenantModule {}
