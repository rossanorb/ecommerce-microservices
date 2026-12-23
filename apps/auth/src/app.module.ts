import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  MailModule,
  SmtpTransport,
  type MailModuleOptions,
  type SmtpTransportOptions,
} from '@nestjs/mail';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { PostgresOutboxStore, fromTypeOrm } from '@nestjs/outbox/postgres';
import { TypeOrmModule, getDataSourceToken } from '@nestjs/typeorm';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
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
import { UserModule } from './tenant_user/user.module';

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
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AuthEnv, true>): MailModuleOptions => {
        const host = config.getOrThrow('SMTP_HOST', { infer: true });
        const port = config.getOrThrow('SMTP_PORT', { infer: true });
        const user = config.getOrThrow('SMTP_USER', { infer: true });
        const password = config.getOrThrow('SMTP_PASSWORD', { infer: true });
        const scheme = port === 465 ? 'smtps' : 'smtp';
        const url = `${scheme}://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}`;
        const transportOptions: SmtpTransportOptions = {
          url,
          pool: true,
          ...(port === 465
            ? {}
            : { startTls: port === 2525 ? 'opportunistic' : 'required' }),
        };

        return {
          transport: new SmtpTransport(transportOptions),
          from: config.getOrThrow('MAIL_FROM', { infer: true }),
          retry: false,
        };
      },
    }),
    OutboxModule.forRoot({
      relay: { pollInterval: '1s' },
      retry: {
        attempts: 10,
        backoff: { delay: '1s', maxDelay: '1m' },
      },
    }),
    AuthModule,
    UserModule,
  ],
  providers: [
    {
      provide: PostgresOutboxStore,
      inject: [getDataSourceToken(), OutboxStorage],
      useFactory: (dataSource: DataSource, outboxStorage: OutboxStorage) =>
        new PostgresOutboxStore(
          { executor: fromTypeOrm(dataSource), migrate: false },
          outboxStorage,
        ),
    },
  ],
})
export class AppModule {}
