# Data Source do TypeORM

> Português | [English](./data-source.en.md)

Documentação do `shared/data-source.ts` (factory principal) e de como ele é usado por cada microserviço para gerar/rodar migrations e carregar entidades.

## Visão geral

O projeto é um monorepo NestJS com vários microserviços (`apps/auth`, futuros `apps/*`) compartilhando o mesmo banco Postgres. Em vez de um `data-source.ts` único com caminhos fixos do `auth`, a configuração foi dividida em dois níveis:

| Arquivo                                       | Papel                                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `shared/data-source.ts`                       | Factory reutilizável `createDataSource({ service, ... })`. Contém toda a lógica: env, conexão, resolução de entidades e migrations. |
| `apps/<service>/data-source.ts`               | Entrypoint fino de cada serviço. Só informa `service`, `.env` e schema de validação.                                                |
| `apps/<service>/entity/index.ts`              | Barrel que exporta as entidades do serviço.                                                                                         |
| `apps/<service>/database/migrations/index.ts` | Barrel que descobre e exporta todas as migrations da pasta.                                                                         |
| `scripts/typeorm.mjs`                         | Runner do CLI do TypeORM por serviço (compila com `tsc` e executa o CLI).                                                           |

```
npm run typeorm:auth -- migration:generate ...
        │
        ▼
scripts/typeorm.mjs auth ...
        │ 1. compila apps/auth + shared com tsc → .typeorm-build/auth
        │ 2. injeta -d .typeorm-build/auth/apps/auth/data-source.js
        ▼
apps/auth/data-source.ts  ──createDataSource({
        │                     service: 'auth',
        │                     envFilePath: [...],
        │                     validationSchema: authEnvSchema,
        │                   })
        ▼
shared/data-source.ts
        │ ConfigModule.forRoot(...)  → carrega/valida .env
        │ new ConfigService()        → lê valores validados
        │ monta DataSourceOptions    → entities/migrations por convenção
        ▼
new DataSource(options)  → export default (usado pelo CLI)
```

## `shared/data-source.ts`

### Interface de entrada

```ts
export interface CreateDataSourceOptions {
  service: string;
  envFilePath?: string[];
  validationSchema?: ConfigModuleOptions['validationSchema'];
  entities?: DataSourceOptions['entities'];
  migrations?: DataSourceOptions['migrations'];
}
```

- `service` (obrigatório): nome do diretório em `apps/`. É o que parametriza o data source.
- `envFilePath`: lista de arquivos `.env` a carregar. Default: `apps/<service>/.env` e `.env`.
- `validationSchema`: schema Standard Schema (Zod) usado para validar o env.
- `entities` / `migrations`: overrides opcionais; por padrão são derivados de `service`.

### Resolução de caminhos (parametrização)

```ts
const rootDir = join(import.meta.dirname, '..');
```

`import.meta.dirname` é o diretório de `shared/`; `rootDir` vira a raiz do repo. É o equivalente ESM ao `__dirname` (que não existe neste projeto).

Com base em `service`, a factory deriva:

```ts
entities = [join(rootDir, 'apps', service, 'entity', 'index.{ts,js}')];
migrations = [
  join(rootDir, 'apps', service, 'database', 'migrations', 'index.{ts,js}'),
];
```

- Aponta para os **barrels** (`index.ts`/`index.js`), não para `*` de arquivos. Assim o TypeORM carrega uma vez o barrel, que por sua vez reexporta tudo — evitando carregar `index` e arquivos individuais ao mesmo tempo (duplicidade).
- O glob `{ts,js}` cobre dois cenários: rodando do fonte (`.ts`) e do build compilado (`.js`). O TypeORM resolve esses globs com `tinyglobby`.
- Novos serviços não precisam alterar `shared/data-source.ts`; basta seguir a convenção de pastas.

### Carregamento e validação do env

```ts
await ConfigModule.forRoot({ envFilePath, validationSchema });
const config = new ConfigService();
```

- Usa o **mesmo padrão do `auth.module.ts`**: `ConfigModule.forRoot` com `envFilePath` e `validationSchema`.
- Nesta versão do `@nestjs/config`, `forRoot` é assíncrono e valida o env com um Standard Schema (Zod, aqui `authEnvSchema`). Variáveis declaradas no schema são convertidas/validadas e gravadas em `process.env`; as não declaradas são preservadas.
- Como o CLI do TypeORM roda **fora do contexto de DI do Nest**, não há injeção de `ConfigService`. Por isso instanciamos `new ConfigService()` após o `forRoot`: ele lê os valores já carregados/validados em `process.env`.
- Precedência: variáveis já presentes em `process.env` vencem as do arquivo `.env`. Útil para apontar para um banco diferente num teste, por exemplo `DB_NAME=outro_banco npm run ...`.

### Montagem das opções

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

- `getOrThrow` falha cedo se alguma variável obrigatória estiver ausente.
- `DB_PORT` chega como string do env; `Number(...)` converte.
- `synchronize: false`: o schema é alterado **somente** por migrations.
- `cache` e `subscribers` ficam desligados/vazios.
- Retorna uma **instância** de `DataSource`, não um objeto de opções. O CLI do TypeORM (`CommandUtils.loadDataSource`) exige que o arquivo `-d` exporte uma instância de `DataSource`.

## Barrels por serviço

### Entidades — `apps/<service>/entity/index.ts`

```ts
import Identities from './Identities.js';

export { Identities };
```

Reexporta as entidades. Ao criar uma nova entidade, adicione o export aqui (e use `@Entity('<tabela>')` se o nome da tabela não for o da classe em minúsculo).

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

- Lê a própria pasta, ignora o `index` e arquivos `.d.ts`, e importa cada `.ts`/`.js`.
- Filtra apenas valores que são função (classes de migration) e junta tudo em `migrations: Function[]`.
- É **assíncrono** (top-level `await`) porque `import()` é dinâmico. Isso não é exigência do TypeORM nem do Zod; é consequência de descobrir os arquivos em runtime. Alternativa mais simples seria usar um glob direto na opção `migrations`, mas o barrel mantém o padrão de um export por serviço.
- O TypeORM recebe esse array via `loadFileClasses` (que percorre `Object.values` do módulo) e registra as classes.
- Archive o arquivo gerado nesta pasta e ele entra automaticamente; nada a editar no barrel.

## Entrypoint por serviço — `apps/<service>/data-source.ts`

```ts
import { createDataSource } from '../../shared/data-source.js';
import { authEnvSchema } from '../../shared/env.js';

export default await createDataSource({
  service: 'auth',
  envFilePath: ['apps/auth/.env', '.env'],
  validationSchema: authEnvSchema,
});
```

- Só fornece o que muda por serviço: nome, arquivos de env e schema.
- `export default await ...` exporta a instância de `DataSource`. O CLI também aceita `Promise<DataSource>` exportada, mas o `await` deixa o tipo explícito.

## Execução via CLI

O `ts-node` 10.9.2 não funciona no Node 24 (o loader ESM resolve `...shared.utils.js.js`), e o `tsx`/esbuild não emite decorators legados exigidos pelo TypeORM. Por isso o runner usa o `tsc` do próprio projeto (que respeita `experimentalDecorators`) e executa o CLI sobre o JS gerado.

### `scripts/typeorm.mjs`

Uso: `node scripts/typeorm.mjs <service> <comando typeorm ...>` (ou via script npm).

O que ele faz:

1. Exige Node 24+ (mensagem clara caso esteja no 22).
2. Valida que `apps/<service>/data-source.ts` existe.
3. Gera um `tsconfig` temporário estendendo o da raiz, com `incremental: false`, `declaration: false`, `outDir` em `.typeorm-build/<service>` e `types: ['node']`.
4. Compila `apps/<service>/data-source.ts`, `apps/<service>/entity/**`, `apps/<service>/database/**` e `shared/**` com `tsc`.
5. Remove qualquer `-d`/`--dataSource` passado pelo usuário e injeta `-d .typeorm-build/<service>/apps/<service>/data-source.js`.
6. Executa `node node_modules/typeorm/cli.js ...` no Node ativo.
7. Limpa `.typeorm-build/<service>` e o tsconfig temporário ao sair.

`.typeorm-build/` é ignorado pelo Git.

### Scripts npm

Há um script genérico e, opcionalmente, aliases por serviço:

```json
"typeorm": "node scripts/typeorm.mjs",
"typeorm:auth": "node scripts/typeorm.mjs auth"
```

Com o genérico, o serviço é o primeiro argumento após `--`:

```bash
npm run typeorm -- auth migration:show
npm run typeorm -- order migration:run
```

Com o alias, o serviço já está fixo:

```bash
npm run typeorm:auth -- migration:show
```

Exemplos completos:

```bash
nvm use 24

# gerar migration (do banco atual para as entidades)
npm run typeorm -- auth migration:generate apps/auth/database/migrations/identities --esm

# rodar / reverter / listar
npm run typeorm -- auth migration:run
npm run typeorm -- auth migration:revert
npm run typeorm -- auth migration:show

# comparar entidades com o banco (não altera nada)
npm run typeorm -- auth schema:log
```

O `--esm` gera a migration com `import` (o projeto é ESM). O caminho passado ao `migration:generate` é sempre o caminho **do fonte** (`apps/<service>/database/migrations/...`); a compilação acontece em paralelo em `.typeorm-build`.

## Adicionando um novo microserviço

1. Criar `apps/<svc>/entity/index.ts` reexportando as entidades.
2. Criar `apps/<svc>/database/migrations/index.ts` (copiar o barrel padrão).
3. Criar `apps/<svc>/data-source.ts` chamando `createDataSource`.
4. Adicionar o schema de env (ou reutilizar `shared/env.ts`).
5. Opcional: adicionar `"typeorm:<svc>": "node scripts/typeorm.mjs <svc>"` no `package.json` (com o script genérico basta `npm run typeorm -- <svc> ...`).

Nada em `shared/data-source.ts` precisa mudar.

## Convenções e armadilhas

- **Nome da tabela**: sem `@Entity('nome')`, o TypeORM usa o nome da classe em minúsculo (`Identities` → `identities`). Se a tabela no banco tiver outro nome, declare explicitamente.
- **`migration:generate` compara com o banco**: se a tabela já existe e bate com as entidades, o comando responde `No changes in database schema were found` e não cria arquivo. Para gerar o SQL de um banco limpo, aponte para um banco vazio, por exemplo `DB_NAME=temp_db npm run typeorm:auth -- migration:generate ...`.
- **ESM**: imports relativos terminam em `.js` (inclusive em `.ts`), e `__dirname` não existe — use `import.meta.dirname`/`import.meta.filename`.
- **Node 24+**: o CLI do TypeORM depende de `require(ESM)` estável. Em Node 22 o CLI quebra no `yargs`; o runner barra versões < 24.
- **Decorators**: entidades usam decorators legados (`experimentalDecorators`). Não rode entidades `.ts` direto com o type-stripping do Node nem com `tsx`; use o runner (`tsc`).
- **`synchronize` permanece `false`**: qualquer mudança de schema deve virar migration.

## Referência rápida de arquivos

- `shared/data-source.ts` — factory `createDataSource`.
- `shared/env.ts` — schemas Zod (`authEnvSchema`, `apiGatewayEnvSchema`).
- `apps/auth/data-source.ts` — entrypoint do auth.
- `apps/auth/entity/index.ts` — barrel de entidades.
- `apps/auth/database/migrations/index.ts` — barrel de migrations.
- `scripts/typeorm.mjs` — runner do CLI por serviço.
