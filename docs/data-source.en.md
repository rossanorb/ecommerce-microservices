# TypeORM Data Source

> [Português](./data-source.md) | English

Documentation for `shared/data-source.ts` (the main factory) and how each microservice uses it to generate/run migrations and load entities.

## Overview

This project is a NestJS monorepo with several microservices (`apps/auth`, future `apps/*`) sharing the same Postgres database. Instead of a single `data-source.ts` hardcoded to `auth`, the configuration is split into two levels:

| File                                          | Role                                                                                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `shared/data-source.ts`                       | Reusable factory `createDataSource({ service, ... })`. Holds all logic: env, connection, entity/migration resolution. |
| `apps/<service>/data-source.ts`               | Thin entrypoint per service. Only supplies `service`, `.env`, and the validation schema.                              |
| `apps/<service>/entity/index.ts`              | Barrel that exports the service's entities.                                                                           |
| `apps/<service>/database/migrations/index.ts` | Barrel that discovers and exports every migration in the folder.                                                      |
| `scripts/typeorm.mjs`                         | Per-service TypeORM CLI runner (compiles with `tsc` and runs the CLI).                                                |

```
npm run typeorm:auth -- migration:generate ...
        │
        ▼
scripts/typeorm.mjs auth ...
        │ 1. compiles apps/auth + shared with tsc → .typeorm-build/auth
        │ 2. injects -d .typeorm-build/auth/apps/auth/data-source.js
        ▼
apps/auth/data-source.ts  ──createDataSource({
        │                     service: 'auth',
        │                     envFilePath: [...],
        │                     validationSchema: authEnvSchema,
        │                   })
        ▼
shared/data-source.ts
        │ ConfigModule.forRoot(...)  → loads/validates .env
        │ new ConfigService()        → reads validated values
        │ builds DataSourceOptions   → entities/migrations by convention
        ▼
new DataSource(options)  → export default (used by the CLI)
```

## `shared/data-source.ts`

### Input interface

```ts
export interface CreateDataSourceOptions {
  service: string;
  envFilePath?: string[];
  validationSchema?: ConfigModuleOptions['validationSchema'];
  entities?: DataSourceOptions['entities'];
  migrations?: DataSourceOptions['migrations'];
}
```

- `service` (required): directory name under `apps/`. This is what parameterizes the data source.
- `envFilePath`: list of `.env` files to load. Default: `apps/<service>/.env` and `.env`.
- `validationSchema`: Standard Schema (Zod) schema used to validate the env.
- `entities` / `migrations`: optional overrides; by default they are derived from `service`.

### Path resolution (parameterization)

```ts
const rootDir = join(import.meta.dirname, '..');
```

`import.meta.dirname` is the `shared/` directory; `rootDir` becomes the repo root. It is the ESM equivalent of `__dirname` (which does not exist in this project).

Based on `service`, the factory derives:

```ts
entities = [join(rootDir, 'apps', service, 'entity', 'index.{ts,js}')];
migrations = [
  join(rootDir, 'apps', service, 'database', 'migrations', 'index.{ts,js}'),
];
```

- It points at the **barrels** (`index.ts`/`index.js`), not a file wildcard. That way TypeORM loads the barrel once, and the barrel re-exports everything — avoiding loading `index` and the individual files at the same time (duplication).
- The `{ts,js}` glob covers two scenarios: running from source (`.ts`) and from the compiled build (`.js`). TypeORM resolves these globs with `tinyglobby`.
- New services do not require changing `shared/data-source.ts`; just follow the folder convention.

### Loading and validating the env

```ts
await ConfigModule.forRoot({ envFilePath, validationSchema });
const config = new ConfigService();
```

- Uses the **same pattern as `auth.module.ts`**: `ConfigModule.forRoot` with `envFilePath` and `validationSchema`.
- In this version of `@nestjs/config`, `forRoot` is asynchronous and validates the env with a Standard Schema (Zod, here `authEnvSchema`). Variables declared in the schema are converted/validated and written to `process.env`; undeclared ones are preserved.
- Because the TypeORM CLI runs **outside Nest's DI context**, there is no `ConfigService` injection. That is why we instantiate `new ConfigService()` after `forRoot`: it reads the values already loaded/validated in `process.env`.
- Precedence: variables already present in `process.env` win over the `.env` file. Useful to point at a different database in a test, e.g. `DB_NAME=other_db npm run ...`.

### Building the options

```ts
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
```

- `getOrThrow` fails early if a required variable is missing.
- `DB_PORT` arrives as a string from the env; `Number(...)` converts it.
- `synchronize: false`: the schema is changed **only** through migrations.
- `cache` and `subscribers` stay off/empty.
- It returns a `DataSource` **instance**, not an options object. The TypeORM CLI (`CommandUtils.loadDataSource`) requires the `-d` file to export a `DataSource` instance.

## Per-service barrels

### Entities — `apps/<service>/entity/index.ts`

```ts
import Identities from './Identities.js';

export { Identities };
```

Re-exports the entities. When adding a new entity, add its export here (and use `@Entity('<table>')` if the table name is not the lowercased class name).

### Migrations — `apps/<service>/database/migrations/index.ts`

```ts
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
```

- Reads its own folder, skips the `index` and `.d.ts` files, and imports every `.ts`/`.js`.
- Keeps only values that are functions (migration classes) and flattens them into `migrations: Function[]`.
- It is **asynchronous** (top-level `await`) because `import()` is dynamic. This is not required by TypeORM or Zod; it is a consequence of discovering files at runtime. A simpler alternative would be a direct glob in the `migrations` option, but the barrel keeps the one-export-per-service pattern.
- TypeORM receives that array via `loadFileClasses` (which walks the module's `Object.values`) and registers the classes.
- Drop a generated file in this folder and it is picked up automatically; nothing to edit in the barrel.

## Per-service entrypoint — `apps/<service>/data-source.ts`

```ts
import { createDataSource } from '../../shared/data-source.js';
import { authEnvSchema } from '../../shared/env.js';

export default await createDataSource({
  service: 'auth',
  envFilePath: ['apps/auth/.env', '.env'],
  validationSchema: authEnvSchema,
});
```

- It only supplies what changes per service: name, env files, and schema.
- `export default await ...` exports the `DataSource` instance. The CLI also accepts an exported `Promise<DataSource>`, but the `await` makes the type explicit.

## Running through the CLI

`ts-node` 10.9.2 does not work on Node 24 (its ESM loader resolves `...shared.utils.js.js`), and `tsx`/esbuild does not emit the legacy decorators TypeORM requires. That is why the runner uses the project's own `tsc` (which honors `experimentalDecorators`) and runs the CLI against the generated JS.

### `scripts/typeorm.mjs`

Usage: `node scripts/typeorm.mjs <service> <typeorm command ...>` (or through an npm script).

What it does:

1. Requires Node 24+ (clear message if you are on 22).
2. Checks that `apps/<service>/data-source.ts` exists.
3. Generates a temporary `tsconfig` extending the root one, with `incremental: false`, `declaration: false`, `outDir` in `.typeorm-build/<service>`, and `types: ['node']`.
4. Compiles `apps/<service>/data-source.ts`, `apps/<service>/entity/**`, `apps/<service>/database/**`, and `shared/**` with `tsc`.
5. Removes any `-d`/`--dataSource` supplied by the user and injects `-d .typeorm-build/<service>/apps/<service>/data-source.js`.
6. Runs `node node_modules/typeorm/cli.js ...` on the active Node.
7. Cleans up `.typeorm-build/<service>` and the temporary tsconfig on exit.

`.typeorm-build/` is ignored by Git.

### npm scripts

There is a generic script and, optionally, per-service aliases:

```json
"typeorm": "node scripts/typeorm.mjs",
"typeorm:auth": "node scripts/typeorm.mjs auth"
```

With the generic one, the service is the first argument after `--`:

```bash
npm run typeorm -- auth migration:show
npm run typeorm -- order migration:run
```

With the alias, the service is already fixed:

```bash
npm run typeorm:auth -- migration:show
```

Full examples:

```bash
nvm use 24

# generate a migration (from the current database to the entities)
npm run typeorm -- auth migration:generate apps/auth/database/migrations/identities --esm

# run / revert / list
npm run typeorm -- auth migration:run
npm run typeorm -- auth migration:revert
npm run typeorm -- auth migration:show

# compare entities with the database (changes nothing)
npm run typeorm -- auth schema:log
```

`--esm` generates the migration with `import` (the project is ESM). The path passed to `migration:generate` is always the **source** path (`apps/<service>/database/migrations/...`); the compilation happens separately in `.typeorm-build`.

## Adding a new microservice

1. Create `apps/<svc>/entity/index.ts` re-exporting the entities.
2. Create `apps/<svc>/database/migrations/index.ts` (copy the standard barrel).
3. Create `apps/<svc>/data-source.ts` calling `createDataSource`.
4. Add the env schema (or reuse `shared/env.ts`).
5. Optional: add `"typeorm:<svc>": "node scripts/typeorm.mjs <svc>"` to `package.json` (with the generic script, `npm run typeorm -- <svc> ...` is enough).

Nothing in `shared/data-source.ts` needs to change.

## Conventions and pitfalls

- **Table name**: without `@Entity('name')`, TypeORM uses the lowercased class name (`Identities` → `identities`). If the database table has a different name, declare it explicitly.
- **`migration:generate` compares against the database**: if the table already exists and matches the entities, the command replies `No changes in database schema were found` and creates no file. To generate the SQL for a clean database, point at an empty one, e.g. `DB_NAME=temp_db npm run typeorm -- auth migration:generate ...`.
- **ESM**: relative imports end in `.js` (even in `.ts`), and `__dirname` does not exist — use `import.meta.dirname`/`import.meta.filename`.
- **Node 24+**: the TypeORM CLI relies on stable `require(ESM)`. On Node 22 the CLI breaks in `yargs`; the runner blocks versions lower than 24.
- **Decorators**: entities use legacy decorators (`experimentalDecorators`). Do not run entity `.ts` files directly with Node's type stripping or with `tsx`; use the runner (`tsc`).
- **`synchronize` stays `false`**: every schema change must become a migration.

## File reference

- `shared/data-source.ts` — `createDataSource` factory.
- `shared/env.ts` — Zod schemas (`authEnvSchema`, `apiGatewayEnvSchema`).
- `apps/auth/data-source.ts` — auth entrypoint.
- `apps/auth/entity/index.ts` — entity barrel.
- `apps/auth/database/migrations/index.ts` — migration barrel.
- `scripts/typeorm.mjs` — per-service CLI runner.
