# Arquitetura do `ecommerce-admin` e fronteiras de tenancy

> Português | [English](./ecommerce-admin-architecture.en.md)

Documento de referência para a futura implementação do microserviço `ecommerce-admin` (painel de cada lojista) e para a divisão de responsabilidades entre ele e o `auth`.

## Contexto e decisão

O projeto está evoluindo de `auth` + `api-gateway` para um conjunto de microserviços. O próximo serviço é o `ecommerce-admin`, onde cada lojista (tenant) cadastra e gerencia o próprio catálogo (produtos, categorias, variantes etc.).

Decisões:

- `tenants` permanece no `auth` como **control plane**: dono de tenant, identidades, vínculo usuário↔tenant, clientes e domínios.
- `ecommerce-admin` é o **data plane** do catálogo, no escopo de cada tenant.
- **Um banco por serviço**, sem FK, join ou transação entre bancos.
- O `tenant_id` é um identificador compartilhado entre serviços — não uma relação de banco.
- O `auth` continua resolvendo domínio/`client_key` → tenant no login e emitindo o JWT com `tenant_id`.

### Por quê?

- O login precisa resolver o tenant antes de autenticar; se `tenants` morasse no admin, o login dependeria de outro serviço.
- `tenants`, `tenant_clients` e `tenant_domains` formam o agregado de contexto de autenticação (`notes/SSO & Tenant.MD`). Separá-los agora criaria duplicidade e sincronização prematura.
- Catálogo é dado de negócio de cada lojista, muda em ritmo diferente e deve ser isolado por serviço/banco.
- Extrair um serviço `tenants` dedicado só se justifica quando onboarding, billing e gestão de domínios crescerem além do que o `auth` comporta.

## Diagrama de arquitetura

```mermaid
flowchart LR
  browser[Lojista / Browser] --> gw[api-gateway]
  gw -->|login / register| auth[auth]
  gw -->|catálogo + JWT| admin[ecommerce-admin]
  auth --> authdb[(ecommerce_auth)]
  admin --> admindb[(ecommerce_admin)]
  auth -. eventos tenant.* .-> admin
  admin -. cache / consulta opcional .-> auth
```

## Fronteiras de responsabilidade

| Assunto | Dono | Observação |
| --- | --- | --- |
| `tenants` | `auth` | Cadastro/onboarding e status do cliente. |
| `tenant_clients` / `tenant_domains` | `auth` | Resolução de aplicação e domínio no login. |
| `identities` / `tenant_users` / `roles` / `tenant_user_roles` | `auth` | Identidade global, credenciais, RBAC. |
| Login e emissão de token | `auth` | JWT carrega `tenant_id`, `sub`, `aud`/`client_key` e scopes. |
| Reserva de `tenant_id` em produtos | `ecommerce-admin` | Coluna UUID, sem FK para o banco do `auth`. |
| `products`, `categories`, `product_variants` | `ecommerce-admin` | Catálogo e estoque da loja. |
| Criação de tenant | `auth` | O admin nunca escreve no banco do `auth`. |

Regra de ouro: **uma entidade tem um único dono**. Se o `ecommerce-admin` precisar criar um tenant, ele chama uma API/evento do `auth`; nunca escreve direto no banco dele.

## Modelo de dados

### `auth` (existente)

Entidades em `apps/auth/entity/`:

- `identities`, `tenants`, `tenant_clients`, `tenant_domains`, `tenant_users`, `roles`, `tenant_user_roles`.

### `ecommerce-admin` (novo)

Todas as tabelas de negócio carregam `tenant_id uuid NOT NULL` indexado. Exemplo mínimo:

```ts
@Entity('products')
@Unique('uq_products_tenant_sku', ['tenantId', 'sku'])
export default class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_products_tenant')
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId?: string | null;

  @Column({ type: 'varchar', length: 120 })
  sku: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ name: 'price_cents', type: 'integer' })
  priceCents: number;

  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
```

Invariantes de multi-tenancy:

- Toda consulta filtra por `tenant_id`.
- Constraints únicas incluem `tenant_id` (ex.: `(tenant_id, sku)`).
- `tenant_id` vem sempre do JWT, nunca de body, query ou path.
- `created_by` guarda o `tenant_user_id` como valor, sem FK para o `auth`.
- FKs são permitidas **apenas dentro** do banco do admin (ex.: `products.category_id → categories.id`).

## Contrato entre os serviços

### JWT

O `auth` emite o token com os dados de tenant e autorização:

```json
{
  "sub": "<tenant_user_id ou identity uuid>",
  "tenant_id": "<uuid do tenant>",
  "aud": "cliente-a-ecommerce",
  "client_key": "cliente-a-ecommerce",
  "roles": ["store_admin"],
  "scopes": ["products.read", "products.create", "products.update"],
  "iat": 0,
  "exp": 0
}
```

O `ecommerce-admin` valida a assinatura, extrai `tenant_id` e scopes e rejeita tokens sem tenant. Enquanto o `auth` usa segredo simétrico (`JWT_SECRET`), o segredo é compartilhado via variável de ambiente/secret manager; migrar para chaves assimétricas (RS256/JWKS) é uma decisão futura.

### Status do tenant

- O `auth` deve recusar login/renovação de tenant suspenso.
- Se o admin precisar exibir nome ou bloquear operações de um tenant suspenso antes do token expirar, manter réplica local read-only ou cache, atualizada por eventos (`tenant.created`, `tenant.updated`, `tenant.suspended`).
- No MVP, confiar em `tenant_id` do token é suficiente; eventos/outbox ficam como evolução.

## Isolamento de bancos e configuração

- **Um banco por serviço.** Em desenvolvimento, um mesmo Postgres pode hospedar bancos separados (`ecommerce_auth` e `ecommerce_admin`), cada um com suas próprias variáveis `DB_*`. Em produção, usar banco/instância dedicada.
- O `auth` hoje usa `DB_NAME=ecommerce`; o novo serviço deve usar um `DB_NAME` próprio (ex.: `ecommerce_admin`). Renomear o banco do `auth` para `ecommerce_auth` é opcional e operacional.
- Cada serviço tem seu `.env`, schema em `shared/env.ts`, `data-source.ts` via `createDataSource` (`shared/data-source.ts`) e barrel de migrations.
- Migrations continuam por serviço: `npm run typeorm -- <service> migration:run`.

## Checklist de implementação

1. Adicionar `ecommerceAdminEnvSchema` em `shared/env.ts` (`PORT`, `HOST`, `JWT_SECRET`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
2. Criar `apps/ecommerce-admin/` seguindo `docs/data-source.md`:
   - `data-source.ts` (usando `createDataSource`)
   - `entity/index.ts`
   - `database/migrations/index.ts`
   - `src/main.ts`, `src/app.module.ts` e módulos de catálogo
3. Registrar o projeto em `nest-cli.json`, criar `tsconfig.app.json`, `Dockerfile`, `.env`/`.example-env`.
4. Adicionar script `typeorm:ecommerce-admin` em `package.json` e o serviço/banco em `docker-compose.yml`.
5. Modelar entidades tenant-scoped e gerar a migration inicial.
6. Implementar guard/estratégia JWT que extrai `tenant_id` e scopes, além de decorator de tenant atual.
7. Expor o catálogo (produtos/categorias) via TCP ou HTTP e registrar o client `ECOMMERCE_ADMIN_SERVICE` no `api-gateway`.
8. Cobrir com testes: isolamento entre tenants, rejeição de token sem tenant/scope e CRUD scoped.

## Segurança e autorização

- RBAC permanece no `auth`; as permissões relevantes do catálogo (`products.*`) são refletidas como scopes no token.
- O admin valida scope antes de cada operação e deriva o tenant exclusivamente do token.
- Testes obrigatórios de acesso cruzado: um usuário do tenant A nunca lê/edita recurso do tenant B, mesmo enviando `tenant_id` de B no payload/URL.

## Decisões em aberto

- JWT simétrico compartilhado vs. chaves assimétricas/JWKS.
- Barramento de eventos/outbox para réplica local de tenant.
- API de provisionamento de tenant no `auth` vs. futuro serviço `tenants`.
- Postgres dedicado por serviço em produção.
- Renomear `DB_NAME` do `auth` para `ecommerce_auth`.
