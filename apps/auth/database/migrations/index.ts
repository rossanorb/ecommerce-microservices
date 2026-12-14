import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const currentDir = import.meta.dirname;
const currentFile = basename(import.meta.filename);

const migrationFiles = readdirSync(currentDir).filter(
  (file) =>
    file !== currentFile && /\.(ts|js)$/.test(file) && !file.endsWith('.d.ts'),
);

export const migrations = (
  await Promise.all(
    migrationFiles.map(async (file) => {
      const module = await import(pathToFileURL(join(currentDir, file)).href);
      return Object.values(module).filter(
        (value): value is Function => typeof value === 'function',
      );
    }),
  )
).flat();
