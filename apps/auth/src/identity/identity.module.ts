import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Identities from '../../entity/Identities';
import { IdentityRepository } from './identity.repository';
import { IdentityService } from './identity.service';

@Module({
  imports: [TypeOrmModule.forFeature([Identities])],
  providers: [IdentityRepository, IdentityService],
  exports: [IdentityRepository, IdentityService],
})
export class IdentityModule {}
