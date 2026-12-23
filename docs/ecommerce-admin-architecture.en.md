# `ecommerce-admin` Architecture and Tenancy Boundaries

> [Português](./ecommerce-admin-architecture.md) | English

Reference document for the future implementation of the `ecommerce-admin` microservice (each merchant's back office) and for the split of responsibilities between it and `auth`.

## Context and decision

The project is evolving from `auth` + `api-gateway` into a set of microservices. The next service is `ecommerce-admin`, where each merchant (tenant) creates and manages their own catalog (products, categories, variants, etc.).

Decisions:

- `tenants` stays in `auth` as the **control plane**: owner of tenant, identities, user↔tenant link, clients, and domains.
- `ecommerce-admin` is the **data plane** for the catalog, scoped to each tenant.
- **One database per service**, with no cross-database FK, join, or transaction.
- `tenant_id` is a shared identifier between services — not a database relationship.
- `auth` still resolves domain/`client_key` → tenant at login and issues the JWT with `tenant_id`.

### Why?

- Login must resolve the tenant before authenticating; if `tenants` lived in admin, login would depend on another service.
- `tenants`, `tenant_clients`, and `tenant_domains` form the authentication context aggregate (`notes/SSO & Tenant.MD`). Splitting them now would create duplication and premature synchronization.
- The catalog is each merchant's business data, changes at a different pace, and should be isolated per service/database.
- Extracting a dedicated `tenants` service only pays off when onboarding, billing, and domain management outgrow `auth`.

## Architecture diagram

```mermaid
flowchart LR
  browser[Merchant / Browser] --> gw[api-gateway]
  gw -->|login / register| auth[auth]
  gw -->|catalog + JWT| admin[ecommerce-admin]
  auth --> authdb[(ecommerce_auth)]
  admin --> admindb[(ecommerce_admin)]
  auth -. tenant.* events .-> admin
  admin -. optional cache / query .-> auth
```

## Responsibility boundaries

| Concern | Owner | Note |
| --- | --- | --- |
| `tenants` | `auth` | Customer onboarding and status. |
| `tenant_clients` / `tenant_domains` | `auth` | Application and domain resolution at login. |
| `identities` / `tenant_users` / `roles` / `tenant_user_roles` | `auth` | Global identity, credentials, RBAC. |
| Login and token issuance | `auth` | JWT carries `tenant_id`, `sub`, `aud`/`client_key`, and scopes. |
| Storing `tenant_id` on products | `ecommerce-admin` | UUID column, no FK to the `auth` database. |
| `products`, `categories`, `product_variants` | `ecommerce-admin` | Store catalog and inventory. |
| Tenant creation | `auth` | Admin never writes to the `auth` database. |

Golden rule: **each entity has a single owner**. If `ecommerce-admin` needs to create a tenant, it calls an `auth` API/event; it never writes directly to the `auth` database.

## Data model

### `auth` (existing)

Entities in `apps/auth/entity/`:

- `identities`, `tenants`, `tenant_clients`, `tenant_domains`, `tenant_users`, `roles`, `tenant_user_roles`.

### `ecommerce-admin` (new)

Every business table carries an indexed `tenant_id uuid NOT NULL`. Minimal example:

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

Multi-tenancy invariants:

- Every query filters by `tenant_id`.
- Unique constraints include `tenant_id` (e.g., `(tenant_id, sku)`).
- `tenant_id` always comes from the JWT, never from body, query, or path.
- `created_by` stores the `tenant_user_id` as a value, with no FK to `auth`.
- FKs are allowed **only within** the admin database (e.g., `products.category_id → categories.id`).

## Service contract

### JWT

`auth` issues the token with tenant and authorization data:

```json
{
  "sub": "<tenant_user_id or identity uuid>",
  "tenant_id": "<tenant uuid>",
  "aud": "cliente-a-ecommerce",
  "client_key": "cliente-a-ecommerce",
  "roles": ["store_admin"],
  "scopes": ["products.read", "products.create", "products.update"],
  "iat": 0,
  "exp": 0
}
```

`ecommerce-admin` verifies the signature, extracts `tenant_id` and scopes, and rejects tokens without a tenant. While `auth` uses a symmetric secret (`JWT_SECRET`), the secret is shared via environment/secret manager; moving to asymmetric keys (RS256/JWKS) is a future decision.

### Tenant status

- `auth` must reject login/refresh for suspended tenants.
- If admin needs to display the tenant name or block operations for a suspended tenant before the token expires, keep a read-only local replica or cache updated by events (`tenant.created`, `tenant.updated`, `tenant.suspended`).
- In the MVP, trusting `tenant_id` from the token is enough; events/outbox are an evolution.

## Database isolation and configuration

- **One database per service.** In development, a single Postgres instance can host separate databases (`ecommerce_auth` and `ecommerce_admin`), each with its own `DB_*` variables. In production, use a dedicated database/instance.
- `auth` currently uses `DB_NAME=ecommerce`; the new service must use its own `DB_NAME` (e.g., `ecommerce_admin`). Renaming the `auth` database to `ecommerce_auth` is optional and operational.
- Each service has its own `.env`, schema in `shared/env.ts`, `data-source.ts` via `createDataSource` (`shared/data-source.ts`), and migrations barrel.
- Migrations stay per service: `npm run typeorm -- <service> migration:run`.

## Implementation checklist

1. Add `ecommerceAdminEnvSchema` to `shared/env.ts` (`PORT`, `HOST`, `JWT_SECRET`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
2. Create `apps/ecommerce-admin/` following `docs/data-source.md`:
   - `data-source.ts` (using `createDataSource`)
   - `entity/index.ts`
   - `database/migrations/index.ts`
   - `src/main.ts`, `src/app.module.ts`, and catalog modules
3. Register the project in `nest-cli.json`, create `tsconfig.app.json`, `Dockerfile`, `.env`/`.example-env`.
4. Add the `typeorm:ecommerce-admin` script to `package.json` and the service/database to `docker-compose.yml`.
5. Model tenant-scoped entities and generate the initial migration.
6. Implement a JWT guard/strategy that extracts `tenant_id` and scopes, plus a current-tenant decorator.
7. Expose the catalog (products/categories) over TCP or HTTP and register the `ECOMMERCE_ADMIN_SERVICE` client in `api-gateway`.
8. Cover with tests: cross-tenant isolation, rejection of tokens without tenant/scope, and scoped CRUD.

## Security and authorization

- RBAC stays in `auth`; relevant catalog permissions (`products.*`) are reflected as scopes in the token.
- Admin validates scope before each operation and derives the tenant exclusively from the token.
- Required cross-tenant tests: a tenant A user never reads/edits tenant B resources, even when sending tenant B's `tenant_id` in the payload/URL.

## Open decisions

- Shared symmetric JWT vs. asymmetric keys/JWKS.
- Event bus/outbox for local tenant replica.
- Tenant provisioning API in `auth` vs. future `tenants` service.
- Dedicated Postgres per service in production.
- Rename `auth`'s `DB_NAME` to `ecommerce_auth`.
