import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const nonEmpty = z.string().min(1);

export const apiGatewayEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: port.default(3000),
  AUTH_SERVICE_HOST: nonEmpty.default('localhost'),
  AUTH_SERVICE_PORT: port.default(3001),
});

export type ApiGatewayEnv = z.infer<typeof apiGatewayEnvSchema>;

export const authEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: nonEmpty.default('0.0.0.0'),
  PORT: port.default(3001),
  JWT_SECRET: z.string().min(1).default('dev-only-secret'),
  DB_HOST: nonEmpty.default('localhost'),
  DB_PORT: port.default(5432),
  DB_NAME: nonEmpty,
  DB_USER: nonEmpty,
  DB_PASSWORD: z.string().min(1),
});

export type AuthEnv = z.infer<typeof authEnvSchema>;
