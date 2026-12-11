import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { authEnvSchema } from '../../../shared/env.js';
import { AuthModule } from './auth.module.js';

const envFile = 'apps/auth/.env';
if (existsSync(envFile)) {
  loadEnvFile(envFile);
}

async function bootstrap() {
  const env = authEnvSchema.parse(process.env);
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AuthModule,
    {
      transport: Transport.TCP,
      options: {
        host: env.HOST,
        port: env.PORT,
      },
    },
  );
  await app.listen();
}
await bootstrap();
