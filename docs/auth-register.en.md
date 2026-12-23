# User registration flow (`auth`)

> [Português](./auth-register.md) | English

Documentation for the `auth` `register` flow, including domain and password validation, identity and tenant-user creation, activation resend, transactional outbox, and email delivery.

## Overview

The `api-gateway` exposes the GraphQL mutation `register(RegisterUserInput: $input) { message }`, with `email`, `password`, `confirm_password`, and `domain`. The resolver sends `{ cmd: 'register' }` over TCP to `auth`; `auth` replies with one of the messages in `shared/messages.ts`.

```mermaid
flowchart TD
  gql[GraphQL register] --> gw[api-gateway]
  gw -->|TCP cmd=register| ctrl[IdentityController]
  ctrl --> domain{TenantDomainsService<br/>finds domain?}
  domain -->|no| DOMAIN_NOT_ALLOWED[DOMAIN_NOT_ALLOWED]
  domain -->|yes| pw{password ===<br/>confirmPassword?}
  pw -->|no| PASSWORDS_DO_NOT_MATCH[PASSWORDS_DO_NOT_MATCH]
  pw -->|yes| user{TenantUser exists<br/>for tenant + email?}
  user -->|pending_verification| resend[resendActivation]
  resend --> CONFIRMATION_EMAIL[CONFIRMATION_EMAIL]
  user -->|other status| ALREADY[REGISTRATION_ALREADY_EXISTS]
  user -->|no| tx[Transaction: identity + pending TenantUser<br/>+ outbox identity.activation_requested]
  tx --> notify[outbox.notify]
  notify --> CONFIRMATION_EMAIL
  tx -. relay .-> handler[ActivationEmailHandler]
  handler --> mail[SMTP email with activation link]
```

## Flow rules

1. The requested domain is resolved to a tenant through `TenantDomainsService.findTenantByDomain`; if it does not exist, return `DOMAIN_NOT_ALLOWED`.
2. `password` must equal `confirmPassword`; otherwise return `PASSWORDS_DO_NOT_MATCH`.
3. The email is normalized with `FieldNormalizer.normalizeEmail` for lookup and normalized persistence.
4. If a `TenantUser` already exists for the tenant and normalized email:
   - `status === 'pending_verification'`: generate a new token, update only `action_token_hash`, and enqueue a new email. Identity, password, profile, and status are not changed. Return `CONFIRMATION_EMAIL`; the previous link stops working.
   - any other status: return `REGISTRATION_ALREADY_EXISTS`.
5. If none exists:
   - Inside a transaction, create or reuse the global identity by the normalized-email hash (`identities.uuid_hash = hashEmail(emailNormalized)`).
   - Create `TenantUsers` with `email`, `emailNormalized`, `passwordHash` (bcrypt, cost 10), `fullName = null`, `status = 'pending_verification'`, and `actionTokenHash`.
   - Enqueue the `identity.activation_requested` event in the same transaction.
   - After commit, call `outbox.notify()` and return `CONFIRMATION_EMAIL`.
6. Concurrency/duplicates: if insertion fails because the identity or tenant-user link already exists, return `REGISTRATION_ALREADY_EXISTS`; persistence failures return `REGISTRATION_FAILED`.

### Activation token and email

- Token: 32 random bytes encoded as `base64url`.
- Only `action_token_hash` (`FieldHasher.hashActionToken`) is stored in the database.
- The outbox payload carries `tenantUserId`, `email`, `domain`, and `tokenEncrypted` (encrypted with `FieldCipher`); the raw token is not stored in plaintext in the database. `domain` is the normalized domain returned by `tenant_domains`, not the raw value submitted by the client.
- `ActivationEmailHandler` consumes `identity.activation_requested` (consumer `identity-activation-email`), decrypts the token, and sends `ActivationMail` to `http://<domain>/activate?token=<token>`. The `/activate` path is fixed and the scheme is `http` for now; enforcing `https` when registering tenant domains is a future improvement.
- Both initial registration and resend for `pending_verification` receive `tenantDomain.domain` from the controller and propagate the domain in the outbox payload.
- The outbox uses `PostgresOutboxStore` with `migrate: false`, relay every `1s`, up to `10` attempts, and backoff from `1s` to `1m`. Permanent email errors (`MailError.permanent`) become `NonRetryableMessageError`.
- The endpoint that consumes the link and activates the user is not implemented in this repository yet.

## Responses

| Situation                             | Message                       |
| ------------------------------------- | ----------------------------- |
| Domain not registered/active          | `DOMAIN_NOT_ALLOWED`          |
| Password and confirmation differ      | `PASSWORDS_DO_NOT_MATCH`      |
| Existing user not pending             | `REGISTRATION_ALREADY_EXISTS` |
| New user or resend for a pending user | `CONFIRMATION_EMAIL`          |
| Persistence failure                   | `REGISTRATION_FAILED`         |

Constants live in `shared/messages.ts`; their values are, respectively, `DOMAIN_NOT_ALLOWED`, `PASSWORDS_DO_NOT_MATCH`, `REGISTRATION_ALREADY_EXISTS`, `AN_EMAIL_CONFIRMATION_HAS_BEEN_SENT`, and `REGISTRATION_FAILED`.

In the `api-gateway`, known `MESSAGES` values are passed through in `RegisterUserOutput.message`; unknown errors become `CONFIRMATION_EMAIL_FAILURE`.

## Configuration and migrations

Variables added to the `auth` schema in `shared/env.ts` (and examples in `apps/auth/.example-env`):

- `SMTP_HOST` (default `sandbox.smtp.mailtrap.io`)
- `SMTP_PORT` (default `2525`)
- `SMTP_USER`
- `SMTP_PASSWORD`
- `MAIL_FROM` (default `no-reply@example.com`)

The activation link does not use an environment variable: it is built from the tenant domain returned by registration lookup (`http://<domain>/activate?token=<token>`).

`AppModule` configures `MailModule` with `SmtpTransport`, `OutboxModule`, and the `PostgresOutboxStore` provider. Before starting the service, apply migrations to the `auth` database:

```bash
nvm use 24 # or ensure Node 24 is on PATH
npm run typeorm:auth -- migration:run
```

Relevant migrations:

- `1797967077996-add-action-token-hash-to-tenant-users.ts`
- `1798000000000-outbox-store.ts`

## Installed dependencies

- `@nestjs/mail@^1.0.1` (installed `1.0.1`): SMTP delivery and email template.
- `@nestjs/outbox@^1.0.1` (installed `1.0.1`): transactional outbox, relay, retry, and handler.
- Transitive through outbox: `@nestjs/store-kit@0.1.4`.

No Redis, BullMQ, or other broker was added.
