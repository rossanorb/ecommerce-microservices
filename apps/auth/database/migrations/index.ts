import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const currentDir = __dirname;
const currentFile = basename(__filename);

const migrationFiles = readdirSync(currentDir).filter(
  (file) =>
    file !== currentFile && /\.(ts|js)$/.test(file) && !file.endsWith('.d.ts'),
);

export const migrations = migrationFiles
  .map((file) => require(join(currentDir, file)) as Record<string, unknown>)
  .flatMap((loaded) =>
    Object.values(loaded).filter(
      (value): value is Function => typeof value === 'function',
    ),
  );
