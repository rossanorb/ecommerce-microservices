import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import type { ApiGatewayEnv } from '../../../shared/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<ApiGatewayEnv, true>>(ConfigService);
  await app.listen(config.getOrThrow('PORT', { infer: true }));
}
bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
