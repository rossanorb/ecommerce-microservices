import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { authEnvSchema } from '../../../shared/env.js';
import type { AuthEnv } from '../../../shared/env.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LocalStrategy } from './security/strategies/local.strategy.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/auth/.env', '.env'],
      validationSchema: authEnvSchema,
    }),
    PassportModule,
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
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AuthEnv, true>): JwtModuleOptions => ({
        secret: config.getOrThrow('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: '1h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, LocalStrategy],
})
export class AuthModule {}
