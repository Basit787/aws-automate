# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

aws-automate is a local, single-user web app that manages several AWS accounts. The user signs in with Better Auth (email + password); the same password encrypts every saved account's access key and secret. For the active account the app works out what its keys may do through IAM, then shows a dashboard limited to those permissions and an AI chatbot (Claude or a local Ollama model). Both can change AWS through the AWS CLI, but only after the user approves a plan listing the exact commands.

- `server/`: NestJS 12, ESM, Better Auth, class-validator DTOs, Swagger at `/docs`, Prisma + Postgres, vitest, oxlint. Port 3001, routes under `/api`.
- `client/`: React 19, TanStack Router (folder routes) / Query / Form, zustand, axios, shadcn/ui + Tailwind 4, Biome. Port 3000.

## Rules

Rules in `.claude/rules/` are instructions, quoted by ID:

- `00-working-agreement.md` (`W#`): applies to all work.
- `10-workspace.md` (`T#`): tooling and formatting.
- `20-backend.md` (`B#`): applies to `server/**`.
- `30-frontend.md` (`F#`): applies to `client/**`.

Skills (`.claude/skills/`): `feature-requirement`, `strict-execution`. Agents (`.claude/agents/`): `api-contract-tracer`, `rules-reviewer`. Use these only when the user names them.

## Commands

```sh
make up | make down | make logs      # Postgres + server + client (docker-compose.yaml), chat via Claude
make full | make full-down           # + Ollama (one alpine/ollama container that pulls qwen2.5:3b on first start) as the chat model and Floci, a local AWS emulator (docker-compose.full.yaml); make full-reset drops volumes
make install | make build | make lint | make test
make dev                             # both apps on the host (needs aws, git, docker and a Postgres in DATABASE_URL)

# server (cd server)
pnpm start:dev
pnpm test                            # src/**/*.spec.ts
pnpm vitest run src/actions/executor.spec.ts -t "re-prepare"
pnpm test:e2e                        # test/*.e2e-spec.ts
pnpm lint && npx tsc --noEmit
pnpm prisma generate                 # after editing prisma/schema.prisma

# client (cd client)
pnpm dev                             # proxies /api → API_TARGET (default http://127.0.0.1:3001)
pnpm exec biome check --write src && npx tsc --noEmit
pnpm generate-routes                 # after adding a route folder
pnpm dlx shadcn@latest add <name>    # new shadcn primitive into src/components/ui
```

Server env is validated by `server/src/schema.ts`; see `server/.env.example`. `LLM_PROVIDER` (`anthropic` | `ollama`) picks the chat model. `DATABASE_URL` selects Postgres for Better Auth and every repository; without it (tests only) they fall back to memory/files.

## Architecture

### Request gate

- App state (`AuthService.state()`, `server/src/auth/`): `setup` (no user or vault), `signed_out` (no Better Auth session), `locked` (session, but keys not decrypted, e.g. after a restart), `needs_account` (signed in, no AWS account saved yet) and `unlocked`.
- Better Auth is mounted at `/api/auth/*` before the JSON parser (`main.ts`). Browser sign-up, password change and user edits there are blocked; `POST /api/setup` creates the user and an empty vault (login only; the first AWS account is added afterwards on `/onboarding` via `POST /api/accounts`), `PUT /api/settings/password` changes both. A sign-in hook decrypts the vault with the sign-in password; sign-out locks it.
- `VaultService` (`server/src/vault/`) holds every account (`StoredAccount`: id, name, keys, region) in one AES-256-GCM blob (scrypt from the password) in the `vaults` table; decrypted keys exist only in memory. Old single-key vaults are migrated on unlock.
- The global `SessionGuard` requires state `unlocked` on every route except `@Public()` ones; otherwise 401 `{ state }`.
- On the client, axios's 401 interceptor refreshes `useStatusStore` (`routes/_lib/stores/`), and `__root.tsx` redirects to `/setup` or `/unlock`.
- The client calls only relative `/api` paths through the Vite proxy (same-origin cookie, no CORS).

### Secrets never leave the runner

`CliRunner` (`server/src/aws/`) runs `aws`, `git` and `docker` with `execFile`.

- The env contains only `PATH`, an isolated `HOME`, the `AWS_*` variables, and `DOCKER_HOST` if set.
- All output passes `scrub()`.
- Executed writes go to `AuditRepository`: `audit.log`, or the `audit_entries` table.

### Accounts

- One account is active (`POST /api/accounts/:id/activate`, switcher in the header). Permissions, resources and chat use the active account; `VaultService.onChange` events (`unlock`, `activate`, `keys`, `remove`, `region`) refresh the per-account permission cache and reset the chat.
- `ActionsService.prepare` stamps each `Plan` with `accountId`/`accountName`; `execute` always runs against that account, even after a switch. Audit rows, permission snapshots and conversations store the account id.

### Permissions

- `permissions/catalog.ts` maps 15 services × view/create/edit/delete to IAM actions and gives each service a probe command.
- `PermissionsService` simulates those actions with `iam simulate-principal-policy`, falling back to the probes.
- `derive.ts` turns `implicitDeny` plus a successful probe into `unknown` (this covers resource-scoped policies).
- Results are cached per account and each refresh is saved by `SnapshotRepository`.

### Actions: one registry for dashboard and chat

- `actions/registry.ts` (`ALL_ACTIONS`, defined in `actions/definitions/`) is the single list. Action ids are the tool names.
- `ViewAction.read()` runs immediately.
- `WriteAction.prepare()` runs only read lookups and returns a `Plan` with the real commands. It supports `{{stepId.name}}` refs, `capture`, `stdinFrom`, `sensitive`, `retry` and `cleanup`.
- `executor.execute()` re-runs `prepare()` and refuses (`needs_approval`) if any write command changed. `prepare` must therefore be deterministic.
- `PlanStore` holds one-shot bundles.
- Dashboard flow: `POST /api/actions/:id/prepare`, then `POST /api/plans/:id/approve` (SSE).
- `run_aws_command` is the guarded raw fallback.
- `actions/definitions/service-lists.ts` gives every catalog service a `listing` view action, so each has a page.
- `ecs_deploy_github` runs clone → docker build/push → ECR/cluster/role/task definition/security group/service → public IP.

### Terminal

- `POST /api/terminal/run` (`server/src/terminal/`) runs one AWS CLI command in the active account: parsed without a shell, guarded by `validateRawArgs` and `assertSafeLocalPaths` (no file access outside a scratch folder), reads run at once, writes need `confirm: true` and are audited (`actionId: terminal`). Accounts can set `endpointUrl` (Floci/LocalStack), passed as `AWS_ENDPOINT_URL`.

### Chat

- `ChatService` talks only to the abstract `LlmClient`, using provider-neutral `ChatMessage`s.
  - `AnthropicLlmClient` (`claude-opus-5-5`, adaptive thinking, strict tools via `cleanSchema`, server-side fallbacks) and `OllamaLlmClient` (`/api/chat`, NDJSON stream) translate to their APIs.
  - Tools are rebuilt each turn from `availableFor(permissionMap)`.
- Approval gate:
  - View tools run inline.
  - Mutating calls are `prepare`d into one bundle, and the loop stops at `pending`.
  - Approve, reject, or a new message (which auto-rejects the plan) resume it.
- Conversations are persisted by `ConversationRepository` (memory, or the `conversations` table).
- SSE events: `text`, `tool`, `plan`, `step`, `result`, `skipped`, `error`, `done`.

### Server conventions

- **Feature folders:** `module`, `controller(s)`, `service`, `dto/` (class-validator classes that `implements` the plain types in `types/`), `parsers/api.parser.ts`, `repositories/`.
- **Controllers:** handlers wrap calls in `try/catch → toHttpException`. `ApiExceptionFilter` shapes errors as `{ error, ... }`.

### Client conventions

- **Routes:** `/welcome` (landing), `/setup` (login only), `/login`, `/unlock`, `/onboarding` (first AWS account), then `/`, `/services/$service` (table with View / Terminal dialogs), `/settings/accounts`, `/settings/accounts/new`, `/settings/security`.
- **Layout:** shadcn `Sidebar` (`components/sidebar/`): account switcher, services, AWS accounts (View / Edit / Keys / Remove through `useAccountDialogStore` + `AccountDialogs`), Security, user menu (Lock, Sign out). Per-resource terminal commands and copyable local commands live in `lib/terminal-commands.ts`. Each is `routes/<route>/index.tsx`, with data access in `_lib/api/api.ts` (axios via `api.client()`, `toApiError`) and `hook.ts` (one TanStack hook per API function, with toasts). Data shared by several routes or the root layout lives in `routes/_lib/api/<area>/`.
- **State:** zustand stores in `routes/_lib/stores/` (status, chat).
- **Forms:** use `useAppForm` (`components/form/`).
- **UI:** shadcn primitives in `components/ui/`, composed through the prop-driven `components/common/` (`AppCard`, `AppAlert`, `PageHeader`, `LevelBadge`) and `components/data-table.tsx`.
- **Auth:** `lib/auth-client.ts` (Better Auth React client) is used only through `routes/_lib/api/auth/` (`useSignIn`, `useSignOut`).
- **Generated:** `routeTree.gen.ts` is generated; `_lib` is excluded from routing (`routeFileIgnorePattern`).
