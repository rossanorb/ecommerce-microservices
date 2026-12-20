import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import type { ApiGatewayEnv } from '../../../../shared/env';
import { AuthResolver } from './auth.resolver';

@Module({
  imports: [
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
