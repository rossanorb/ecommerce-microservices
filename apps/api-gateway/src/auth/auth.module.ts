import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ThrottlerModule } from '@nestjs/throttler';
import type { ApiGatewayEnv } from '../../../../shared/env';
import { MESSAGES } from '../../../../shared/messages';
import { AuthResolver } from './auth.resolver';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<ApiGatewayEnv, true>) => ({
        errorMessage: MESSAGES.TOO_MANY_REQUESTS,
        throttlers: [
          {
            limit: config.getOrThrow('ACTIVATION_THROTTLE_LIMIT', {
              infer: true,
            }),
            ttl:
              config.getOrThrow('ACTIVATION_THROTTLE_WINDOW_MINUTES', {
                infer: true,
              }) * 60_000,
            blockDuration:
              config.getOrThrow('ACTIVATION_THROTTLE_BLOCK_MINUTES', {
                infer: true,
              }) * 60_000,
          },
        ],
      }),
    }),
    ClientsModule.registerAsync([
      {
        name: 'AUTH_SERVICE',
        inject: [ConfigService],
        useFactory: (config: ConfigService<ApiGatewayEnv, true>) => ({
          transport: Transport.TCP,
          options: {
            host: config.getOrThrow('AUTH_SERVICE_HOST', { infer: true }),
            port: config.getOrThrow('AUTH_SERVICE_PORT', { infer: true }),
          },
        }),
      },
    ]),
  ],
  providers: [AuthResolver],
  exports: [ClientsModule],
})
export class AuthModule {}
