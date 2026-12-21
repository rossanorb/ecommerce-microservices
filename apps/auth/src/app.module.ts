import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AuthEnv } from '../../../shared/env';
import { authEnvSchema } from '../../../shared/env';
import {
  Identities,
  Roles,
  TenantClients,
  TenantDomains,
  TenantUsers,
  TenantUsersRoles,
  Tenants,
} from '../entity';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/auth/.env', '.env'],
      validationSchema: authEnvSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<AuthEnv, true>,
      ): TypeOrmModuleOptions => ({
        type: 'postgres',
        host: config.getOrThrow('DB_HOST', { infer: true }),
        port: config.getOrThrow('DB_PORT', { infer: true }),
        username: config.getOrThrow('DB_USER', { infer: true }),
        password: config.getOrThrow('DB_PASSWORD', { infer: true }),
        database: config.getOrThrow('DB_NAME', { infer: true }),
        entities: [
          Identities,
          Roles,
          TenantClients,
          TenantDomains,
          TenantUsers,
          TenantUsersRoles,
          Tenants,
        ],
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    AuthModule,
  ],
})
export class AppModule {}
