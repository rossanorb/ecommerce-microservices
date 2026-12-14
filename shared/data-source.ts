import { ConfigModule, ConfigService } from '@nestjs/config';
import type { ConfigModuleOptions } from '@nestjs/config';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import type { DataSourceOptions } from 'typeorm';

export interface CreateDataSourceOptions {
  service: string;
  envFilePath?: string[];
  validationSchema?: ConfigModuleOptions['validationSchema'];
  entities?: DataSourceOptions['entities'];
  migrations?: DataSourceOptions['migrations'];
}

const rootDir = join(import.meta.dirname, '..');

export async function createDataSource({
  service,
  envFilePath = [`apps/${service}/.env`, '.env'],
  validationSchema,
  entities = [join(rootDir, 'apps', service, 'entity', 'index.{ts,js}')],
  migrations = [
    join(rootDir, 'apps', service, 'database', 'migrations', 'index.{ts,js}'),
  ],
}: CreateDataSourceOptions): Promise<DataSource> {
  await ConfigModule.forRoot({ envFilePath, validationSchema });

  const config = new ConfigService();

  const options: DataSourceOptions = {
    type: 'postgres',
    host: config.getOrThrow<string>('DB_HOST'),
    port: Number(config.getOrThrow<string>('DB_PORT')),
    username: config.getOrThrow<string>('DB_USER'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_NAME'),
    entities,
    migrations,
    subscribers: [],
    synchronize: false,
    cache: false,
  };

  return new DataSource(options);
}
