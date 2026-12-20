import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repo = join(import.meta.dirname, '..');
const [service, ...rawArgs] = process.argv.slice(2);

if (!service) {
  console.error(
    'Uso: node scripts/typeorm.mjs <service> <comando typeorm ...>\n' +
      'Ex.: npm run typeorm:auth -- migration:generate apps/auth/database/migrations/foo',
  );
  process.exit(1);
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 24) {
  console.error(
    `Use Node 24+ (atual: ${process.versions.node}). Ex.: nvm use 24`,
  );
  process.exit(1);
}

const dataSourceSource = join(repo, 'apps', service, 'data-source.ts');
if (!existsSync(dataSourceSource)) {
  console.error(`Data source não encontrado: ${dataSourceSource}`);
  process.exit(1);
}

const buildDir = join(repo, '.typeorm-build', service);
const tsconfigPath = join(tmpdir(), `typeorm-${service}-${process.pid}.json`);
const abs = (path) => join(repo, path);

const tsconfig = {
  extends: abs('tsconfig.json'),
  compilerOptions: {
    noEmit: false,
    incremental: false,
    declaration: false,
    outDir: buildDir,
    rootDir: repo,
    typeRoots: [abs('node_modules/@types')],
    types: ['node'],
  },
  files: [],
  references: [],
  include: [
    abs(`apps/${service}/data-source.ts`),
    abs(`apps/${service}/entity/**/*.ts`),
    abs(`apps/${service}/database/**/*.ts`),
    abs('shared/**/*.ts'),
  ],
  exclude: [abs('**/*.spec.ts')],
};

writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));

const cleanup = () => {
  rmSync(buildDir, { recursive: true, force: true });
  rmSync(tsconfigPath, { force: true });
};
process.on('exit', cleanup);

const tsc = spawnSync(
  process.execPath,
  [abs('node_modules/typescript/bin/tsc'), '-p', tsconfigPath],
  { cwd: repo, stdio: 'inherit' },
);
if (tsc.status !== 0) {
  process.exit(tsc.status ?? 1);
}

const args = [];
for (let index = 0; index < rawArgs.length; index++) {
  const arg = rawArgs[index];
  if (arg === '-d' || arg === '--dataSource') {
    index++;
    continue;
  }
  if (arg.startsWith('--dataSource=')) {
    continue;
  }
  args.push(arg);
}

args.push('-d', join(buildDir, 'apps', service, 'data-source.js'));

const cli = spawnSync(
  process.execPath,
  [abs('node_modules/typeorm/cli.js'), ...args],
  { cwd: repo, stdio: 'inherit', env: process.env },
);

process.exit(cli.status ?? 1);
