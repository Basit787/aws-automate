# Contributing to aws-automate

Thanks for helping. aws-automate is a local, single-user web app that manages AWS and Azure accounts: it works out what each credential may do, shows a dashboard limited to that, and changes the cloud only after you approve a plan listing the exact commands. Please keep that promise intact in every change.

By contributing you agree that your work is released under the [MIT License](LICENSE) and that you follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- **Bugs and small fixes:** open a pull request directly, or an issue first if you are unsure.
- **New features, new services or new clouds:** open an issue first so we can agree on the approach before you write a lot of code.
- **Security problems:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Never paste real keys or secrets** into issues, pull requests, tests or screenshots. Use the local emulator's `test` / `test` keys.

## Set up

You need Docker. For running the apps outside Docker you also need Node 24, pnpm 12, the AWS CLI v2, the Azure CLI, git and a Postgres database.

```sh
cp server/.env.example server/.env    # set BETTER_AUTH_SECRET (openssl rand -hex 32)
make full                             # Postgres + hot-reloading server and client + LocalEmu
open http://localhost:3000
```

`make full` also starts **LocalEmu**, a local AWS emulator, so you can work without a real AWS account. Create your login, then add an AWS account: in development the form is pre-filled with name `test`, keys `test` / `test`, region `ap-south-1` and endpoint `http://host.docker.internal:4566`. Azure has no emulator; Azure changes need a real subscription.

Other targets: `make up` (production-like images), `make dev` (both apps on your machine), `make logs`, `make full-down`, `make full-reset` (also deletes the database and emulator data). See [docs/getting-started.md](docs/getting-started.md) and [docs/docker.md](docs/docker.md).

## Project layout

| Path | What it is |
| --- | --- |
| `server/` | NestJS API on port 3001, routes under `/api`, Prisma + Postgres, Better Auth, vitest, oxlint, Prettier |
| `client/` | React 19 app on port 3000: TanStack Router / Query / Form, zustand, shadcn/ui + Tailwind 4, Biome |
| `docs/` | User docs, also served by the app at `/docs` |

[docs/architecture.md](docs/architecture.md) explains how the pieces fit together.

## Ground rules for changes

These protect the user's cloud and credentials. Pull requests that break them will not be merged.

1. **Every cloud change is an action with a plan.** A new write is a `WriteAction` in `server/src/actions/definitions/`, registered in `ALL_ACTIONS`, with its IAM actions declared. `prepare()` runs only read lookups and returns the exact commands; it must be deterministic, because the executor re-runs it before executing and refuses if a write command changed. Never run a write from a controller, a service or `prepare()`.
2. **Secrets never leave the CLI runner.** Keys go only into `CliRunner` through its environment, never as command arguments. Command output passes `scrub()`. No response, log line, event or audit entry may contain a secret or a full access key ID.
3. **The client mirrors server shapes by hand.** There is no shared package. When a response or event shape changes, update the matching client type in the same pull request; nothing fails at compile time when they drift.
4. **Tests never touch a real cloud.** Use the fakes in the existing specs: no network, no real AWS or Azure calls.
5. **Keep the diff focused.** One change per pull request, no unrelated renames or reformatting, and no new dependencies without discussing them first.
6. **Don't edit generated files**: `client/src/routeTree.gen.ts`, `dist/`, `.tanstack/`. Run `pnpm generate-routes` in `client/` after adding a route folder, and `pnpm prisma generate` in `server/` after editing `prisma/schema.prisma`.

### Code style

- **Server:** Prettier (single quotes, trailing commas, two spaces); relative imports end in `.js`. Keep value imports for injected Nest classes, because dependency injection reads them at runtime. Controllers wrap each handler in `try/catch` and throw `toHttpException(...)`. Request bodies are class-validator DTOs that implement a plain type in the feature's `types/` folder.
- **Client:** Biome. Each route has its data access in `_lib/api/api.ts` (axios) and `_lib/api/hook.ts` (one TanStack Query hook per API function). Forms use `useAppForm`. Build UI from the shadcn primitives in `components/ui/` and the wrappers in `components/common/`, using theme tokens rather than raw colours.
- **Comments:** a short line only where the reason is not obvious, such as a security reason or a cloud quirk.

## Check your change

Run the checks for each project you touched:

```sh
# server
cd server
pnpm lint
npx tsc --noEmit
pnpm test
pnpm test:e2e

# client
cd client
pnpm exec biome check --write src
npx tsc --noEmit
```

`make lint` and `make test` run both projects. For UI changes, also try the change in the browser against LocalEmu.

## Pull requests

- Branch from `main` with a typed prefix: `feat/`, `fix/`, `chore/`, `refactor/` or `docs/`, then a short kebab-case name, for example `feat/gcp-storage-buckets`.
- Write the title as what the change does, for example "Add Cloud Storage bucket listing".
- Fill in the pull request template: what changed, why, and how you tested it. Add a screenshot for visible UI changes.
- Update `docs/` when behaviour that users see changes.
- Keep pull requests small enough to review in one sitting; split large work into steps.

A maintainer will review, may ask for changes, and merges once the checks pass.
