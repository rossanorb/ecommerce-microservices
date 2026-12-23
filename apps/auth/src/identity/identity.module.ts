import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import type { AuthEnv } from '../../../../shared/env';
import Identities from '../../entity/Identities';
import { TenantModule } from '../tenant_domains/tenant-domains.module';
import { UserModule } from '../tenant_user/user.module';
import { ActivationEmailHandler } from './activation-email.handler';
import { ActivationMail } from './activation.mail';
import { IdentityController } from './identity.controller';
import { IdentityRepository } from './identity.repository';
import { IdentityService } from './identity.service';

@Module({
  imports: [TypeOrmModule.forFeature([Identities]), UserModule, TenantModule],
  providers: [
    {
      provide: FieldCipher,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AuthEnv, true>) =>
        new FieldCipher(
          Buffer.from(
            config.getOrThrow('FIELD_ENCRYPTION_KEY', { infer: true }),
            'base64',
          ),
        ),
    },
    {
      provide: FieldHasher,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AuthEnv, true>) =>
        new FieldHasher(
          Buffer.from(
            config.getOrThrow('FIELD_HASH_KEY', { infer: true }),
            'base64',
          ),
        ),
    },
    IdentityRepository,
    IdentityService,
    ActivationMail,
    ActivationEmailHandler,
  ],
  controllers: [IdentityController],
  exports: [],
})
export class IdentityModule {}
