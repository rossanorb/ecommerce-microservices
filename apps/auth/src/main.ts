import { NestFactory } from '@nestjs/core';
import { AuthModule } from './auth.module.js';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AuthModule, 
    {
      transport: Transport.TCP,
      options: {
        host: process.env.HOST ?? '0.0.0.0',
        port: parseInt(process.env.PORT ?? '3001'),
      },
    }
  );
  await app.listen();
}
await bootstrap();
