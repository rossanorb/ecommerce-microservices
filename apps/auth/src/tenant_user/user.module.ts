import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FieldHasher } from '../../../../shared/encryption/field-hasher';
import type { AuthEnv } from '../../../../shared/env';
import { Identities, TenantUsers } from '../../entity';
import { UserController } from './user.controller';
import { UserRepository } from './user.repository';
import { UserService } from './user.service';

@Module({
  imports: [TypeOrmModule.forFeature([TenantUsers, Identities])],
  providers: [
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
    UserService,
    UserRepository,
  ],
  controllers: [UserController],
  exports: [UserService],
})
export class UserModule {}
