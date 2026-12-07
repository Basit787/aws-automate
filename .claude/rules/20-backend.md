---
paths:
  - "server/**"
---

# Backend (NestJS server) — quote as `B3`

### B1 One feature folder, fixed file roles
`server/src/<feature>/`: `<feature>.module.ts`, `<feature>.controller.ts`
(more controllers when the routes split, e.g. `settings.controller.ts`,
`plans.controller.ts`), `<feature>.service.ts`, `dto/*.dto.ts`,
`parsers/api.parser.ts`, `types/*.types.ts`, `repositories/` (an abstract `<x>.repository.ts` plus
one implementation per storage). Features: `auth` (Better Auth, status/setup/unlock), `vault` (accounts), `permissions`, `actions`
(AWS actions live in `actions/definitions/`), `chat` (`llm/` holds the provider
clients). Shared: `common/` (`http/to-http-exception.ts`,
`filters/api-exception.filter.ts`, `sse/`), `aws/` (CLI runner), `database/`.

### B2 Controllers are thin and wrap every handler
One service call per handler inside
`try { return await this.x.y(...) } catch (error) { throw toHttpException(error, "Could not <verb> the <thing>") }`.
`toHttpException` passes Nest exceptions through, turns `ActionError` into 403
`{ error }`, and anything else into a logged 500. Class: `@ApiTags(...)`;
handlers returning a DTO get `@ApiOkResponse({ type: XDto })`; a non-create
`POST` gets `@HttpCode(200)`. SSE handlers take `@Res()`, use `openSse(res)` and
always end with a `done` event. Errors reach clients as `{ error, ... }`
(`ApiExceptionFilter`).

### B3 Every route needs a Better Auth session and an unlocked vault unless `@Public()`
`SessionGuard` (global `APP_GUARD`, `auth/`) checks `AuthService.state()`:
anything but `unlocked` is 401 `{ state }`, except handlers marked
`@AllowWithoutAccount()` (add account, lock, password, delete), which also
run in `needs_account`. Only `status`, `setup` and `unlock`
are public. Never read cookies by hand. Better Auth endpoints that would bypass
the vault (browser sign-up, change-password, user edits) stay blocked in
`better-auth.ts`; user creation and password changes go through `AuthController`
so the vault is created / re-encrypted with the same password.

### B4 Types first; DTOs implement them; parsers shape output
Each feature's request/response shapes are plain types in
`<feature>/types/<feature>.types.ts` (`ChangePasswordInput`, `StatusResponse`),
one property per line — never a one-line `{ a: string; b: string }` object type.
Request bodies are classes in `dto/` that `implements` that type
(`export class ChangePasswordDto implements ChangePasswordInput`), with
class-validator decorators and `@ApiProperty` / `@ApiPropertyOptional`; the global `ValidationPipe` has
`whitelist` + `transform`. Responses go through `to<X>Dto(...)` in
`parsers/api.parser.ts`. Action inputs are the exception: each action's zod
`inputSchema` is also its Claude/Ollama tool schema, so `prepare` bodies are
validated with it in `ActionsService`.

### B5 Secrets never leave `CliRunner`
AWS keys come only from `VaultService.secrets()` and go only into
`CliRunner.run()` (env, never args). Every stdout/stderr passes `scrub()`. No
response, log, SSE event, audit row, tool result or prompt may contain the
secret or a full access key id — use `maskKeyId()`. Every executed write step
goes to `AuditRepository.append()`.

### B6 Actions: view reads, write plans, the executor re-checks
`ViewAction.read()` never writes. `WriteAction.prepare()` runs only read lookups
(`awsRead`, `awsTry`) and returns a `Plan` with the real commands; throw
`ActionError` for anything the user should see. Declare IAM actions in
`iamActions` and in `CATALOG` / `EXTRA_ACTIONS`. `execute()` re-runs `prepare()`
and refuses (`needs_approval`) if a write command changed, so `prepare` is
deterministic (content-hashed temp paths, sorted lists). Never call `CliRunner`
for a write outside `execute()` (`W22`).

### B7a Everything is per AWS account
Code that touches AWS takes an account: `VaultService.secretsFor(id)` /
`identityFor(id)`, `PermissionsService.get(accountId)`, `ActionsService.ctx(id)`.
Plans carry `accountId` and always execute in it. New persisted rows store
`accountId`. React to switches through `VaultService.onChange`, never by polling.

### B7 Storage is chosen once, by `DATABASE_URL`
Each repository has a no-database implementation (file / memory / noop) and a
Prisma one, picked in the module's `useFactory` from the `PRISMA` token (`null`
without `DATABASE_URL`). New persisted data: add the model to
`server/prisma/schema.prisma` (`@@map("<plural>")`, a `//` comment above
non-obvious models), an abstract repository, both implementations. Schemas are
applied with `prisma db push` (no migrations).

### B8 Chat goes through `LlmClient`
`ChatService` only talks to the abstract `LlmClient` with provider-neutral
`ChatMessage`s; `AnthropicLlmClient` and `OllamaLlmClient` translate (tool
calls, tool results, stop reasons). The provider is `LLM_PROVIDER`. Tools are
rebuilt each turn from `availableFor(map)`; all tool results for one assistant
turn go back in ONE user message; a pending plan is auto-rejected when the user
sends a new message.

### B9 Config goes through `src/schema.ts`
Add a key with a joi default, read it with `ConfigService.getOrThrow<T>()`, and
add it to `server/.env.example` and the `server` service in
`docker-compose.yaml` / `docker-compose.full.yaml`.

### B10 Specs sit beside the file and never touch AWS
`<name>.spec.ts` next to the code (vitest globals); e2e in `server/test/` with
`ConfigService` and `CliRunner` overridden and a temp `DATA_DIR`. Fakes only:
no network, no real AWS, no real model calls. Write tests only when asked (`W1`).
