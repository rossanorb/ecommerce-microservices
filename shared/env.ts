import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const nonEmpty = z.string().min(1);
const base64Key32 = z.string().refine((value) => {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    return false;
  }
  return Buffer.from(value, 'base64').length === 32;
}, 'Secret key must be base64-encoded 32 bytes');

export const apiGatewayEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: port.default(3000),
  AUTH_SERVICE_HOST: nonEmpty.default('localhost'),
  AUTH_SERVICE_PORT: port.default(3001),
  ACTIVATION_THROTTLE_LIMIT: z.coerce.number().int().min(1).default(5),
  ACTIVATION_THROTTLE_WINDOW_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .default(15),
  ACTIVATION_THROTTLE_BLOCK_MINUTES: z.coerce.number().int().min(1).default(15),
});

export type ApiGatewayEnv = z.infer<typeof apiGatewayEnvSchema>;

export const authEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: nonEmpty.default('0.0.0.0'),
  PORT: port.default(3001),
  JWT_SECRET: z.string().min(1).default('dev-only-secret'),
  FIELD_ENCRYPTION_KEY: base64Key32,
  FIELD_HASH_KEY: base64Key32,
  DB_HOST: nonEmpty.default('localhost'),
  DB_PORT: port.default(5432),
  DB_NAME: nonEmpty,
  DB_USER: nonEmpty,
  DB_PASSWORD: z.string().min(1),
  SMTP_HOST: nonEmpty.default('sandbox.smtp.mailtrap.io'),
  SMTP_PORT: port.default(2525),
  SMTP_USER: nonEmpty,
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: nonEmpty.default('no-reply@example.com'),
});

export type AuthEnv = z.infer<typeof authEnvSchema>;

export const uuidSchema = z.enum(['EMAIL', 'CPF']);

export type UuidSchema = z.infer<typeof uuidSchema>;
