# Fluxo de registro de usuário (`auth`)

> Português | [English](./auth-register.en.md)

Documentação do fluxo de `register` no `auth`, incluindo validação de domínio e senha, criação de identidade e vínculo no tenant, reenvio de ativação, outbox transacional e envio do e-mail.

## Visão geral

O `api-gateway` expõe a mutation GraphQL `register(RegisterUserInput: $input) { message }`, com `email`, `password`, `confirm_password` e `domain`. O resolver envia `{ cmd: 'register' }` via TCP ao `auth`; o `auth` responde com uma das mensagens de `shared/messages.ts`.

```mermaid
flowchart TD
  gql[GraphQL register] --> gw[api-gateway]
  gw -->|TCP cmd=register| ctrl[IdentityController]
  ctrl --> domain{TenantDomainsService<br/>encontra o domínio?}
  domain -->|não| DOMAIN_NOT_ALLOWED[DOMAIN_NOT_ALLOWED]
  domain -->|sim| pw{password ===<br/>confirmPassword?}
  pw -->|não| PASSWORDS_DO_NOT_MATCH[PASSWORDS_DO_NOT_MATCH]
  pw -->|sim| user{TenantUser existe<br/>para tenant + email?}
  user -->|pending_verification| resend[resendActivation]
  resend --> CONFIRMATION_EMAIL[CONFIRMATION_EMAIL]
  user -->|outro status| ALREADY[REGISTRATION_ALREADY_EXISTS]
  user -->|não| tx[Transação: identidade + TenantUser pending<br/>+ outbox identity.activation_requested]
  tx --> notify[outbox.notify]
  notify --> CONFIRMATION_EMAIL
  tx -. relay .-> handler[ActivationEmailHandler]
  handler --> mail[E-mail SMTP com link de ativação]
```

## Regras do fluxo

1. O domínio informado é resolvido para um tenant via `TenantDomainsService.findTenantByDomain`; se não existir, retorna `DOMAIN_NOT_ALLOWED`.
2. `password` deve ser igual a `confirmPassword`; caso contrário, retorna `PASSWORDS_DO_NOT_MATCH`.
3. O e-mail é normalizado com `FieldNormalizer.normalizeEmail` para consulta e persistência normalizada.
4. Se já existir `TenantUser` para o tenant e e-mail normalizado:
   - `status === 'pending_verification'`: gera novo token, atualiza apenas `action_token_hash` e enfileira um novo e-mail. Nenhuma identidade, senha, perfil ou status é alterado. Retorna `CONFIRMATION_EMAIL` e o link anterior deixa de valer.
   - qualquer outro status: retorna `REGISTRATION_ALREADY_EXISTS`.
5. Se não existir:
   - Dentro de uma transação, cria ou reutiliza a identidade global pelo hash do e-mail normalizado (`identities.uuid_hash = hashEmail(emailNormalized)`).
   - Cria `TenantUsers` com `email`, `emailNormalized`, `passwordHash` (bcrypt, custo 10), `fullName = null`, `status = 'pending_verification'` e `actionTokenHash`.
   - Enfileira o evento `identity.activation_requested` na mesma transação.
   - Após o commit, chama `outbox.notify()` e retorna `CONFIRMATION_EMAIL`.
6. Concorrência/duplicidade: se a inserção falhar por identidade ou vínculo já existente, retorna `REGISTRATION_ALREADY_EXISTS`; falhas de persistência retornam `REGISTRATION_FAILED`.

### Token e e-mail de ativação

- Token: 32 bytes aleatórios em `base64url`.
- No banco fica somente `action_token_hash` (`FieldHasher.hashActionToken`).
- O payload do outbox leva `tenantUserId`, `email`, `domain` e `tokenEncrypted` (cifrado com `FieldCipher`); o token bruto não fica em texto plano no banco. O `domain` é o domínio normalizado retornado por `tenant_domains`, não o valor bruto enviado pelo cliente.
- `ActivationEmailHandler` consome `identity.activation_requested` (consumer `identity-activation-email`), decifra o token e envia `ActivationMail` para `http://<domain>/activate?token=<token>`. O caminho `/activate` é fixo e o protocolo é `http` por enquanto; a validação de `https` no cadastro de domínios do tenant fica para uma evolução futura.
- Tanto o registro inicial quanto o reenvio para `pending_verification` recebem `tenantDomain.domain` do controller e propagam o domínio no payload do outbox.
- O outbox usa `PostgresOutboxStore` com `migrate: false`, relay a cada `1s`, até `10` tentativas e backoff de `1s` até `1m`. Erros permanentes de e-mail (`MailError.permanent`) são convertidos em `NonRetryableMessageError`.
- O endpoint que consome o link e ativa o usuário ainda não está implementado neste repositório.

## Respostas

| Situação                              | Mensagem                      |
| ------------------------------------- | ----------------------------- |
| Domínio não cadastrado/ativo          | `DOMAIN_NOT_ALLOWED`          |
| Senha e confirmação diferentes        | `PASSWORDS_DO_NOT_MATCH`      |
| Usuário existente não pendente        | `REGISTRATION_ALREADY_EXISTS` |
| Novo usuário ou reenvio para pendente | `CONFIRMATION_EMAIL`          |
| Falha de persistência                 | `REGISTRATION_FAILED`         |

As constantes ficam em `shared/messages.ts` e os valores são, respectivamente, `DOMAIN_NOT_ALLOWED`, `PASSWORDS_DO_NOT_MATCH`, `REGISTRATION_ALREADY_EXISTS`, `AN_EMAIL_CONFIRMATION_HAS_BEEN_SENT` e `REGISTRATION_FAILED`.

No `api-gateway`, mensagens conhecidas de `MESSAGES` são repassadas em `RegisterUserOutput.message`; erros desconhecidos viram `CONFIRMATION_EMAIL_FAILURE`.

## Configuração e migrações

Variáveis adicionadas ao schema do `auth` em `shared/env.ts` (e exemplos em `apps/auth/.example-env`):

- `SMTP_HOST` (padrão `sandbox.smtp.mailtrap.io`)
- `SMTP_PORT` (padrão `2525`)
- `SMTP_USER`
- `SMTP_PASSWORD`
- `MAIL_FROM` (padrão `no-reply@example.com`)

O link de ativação não usa variável de ambiente: ele é montado com o domínio do tenant retornado no cadastro (`http://<domain>/activate?token=<token>`).

O `AppModule` configura `MailModule` com `SmtpTransport`, `OutboxModule` e o provider `PostgresOutboxStore`. Antes de subir o serviço, aplique as migrações no banco do `auth`:

```bash
nvm use 24 # ou garanta Node 24 no PATH
npm run typeorm:auth -- migration:run
```

Migrações relevantes:

- `1797967077996-add-action-token-hash-to-tenant-users.ts`
- `1798000000000-outbox-store.ts`

## Dependências instaladas

- `@nestjs/mail@^1.0.1` (instalada `1.0.1`): envio SMTP e template do e-mail.
- `@nestjs/outbox@^1.0.1` (instalada `1.0.1`): outbox transacional, relay, retry e handler.
- Transitiva via outbox: `@nestjs/store-kit@0.1.4`.

Não foram adicionados Redis, BullMQ ou outro broker.
