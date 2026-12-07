# Workspace and tooling — quote as `T3`

### T1 Check with each project's own commands
`server/` and `client/` are separate pnpm projects (no root workspace, no turbo).
Server: typecheck `cd server && npx tsc --noEmit`, lint `pnpm lint` (oxlint
`--type-aware`), tests `pnpm test -- <file or pattern>` (`-t "<name>"` for one
test), e2e `pnpm test:e2e`. Client: typecheck `cd client && npx tsc --noEmit`,
lint/format `pnpm exec biome check --write <files>`, tests `pnpm test`.
`make lint` / `make build` run both. Type-check once, at the end.

### T2 Never hand-edit generated files
`client/src/routeTree.gen.ts` (TanStack Router plugin regenerates it from
`client/src/routes/`), `dist/`, `.tanstack/`. Change the route files instead.

### T3 The client mirrors server shapes by hand
There is no shared package: response bodies, SSE payloads and the permission
map are re-declared in `client/src/lib/types.ts`. A server shape change updates
that file in the same change (`W20`).
Why: nothing fails at compile time when the two drift; the UI just breaks.

### T4 Dependencies live in each project's `package.json`
Add to `server/` or `client/` only, with that project's pnpm. No new dependency
unless asked (`W3`).

### T5 Formatting follows each project's formatter
Server: Prettier (`server/.prettierrc`): single quotes, trailing commas, 2
spaces; relative imports end in `.js` (nodenext ESM). Client: Biome
(`client/biome.json`): tabs, double quotes, organized imports, `#/*` or relative
imports. The server keeps value imports for injected classes — don't turn them
into `import type`.
Why: Nest DI reads constructor types at runtime; a type-only import breaks injection.

### T6 Comments: one line, only for the why
A short `//` line above the code, only where it is not self-evident (a security
reason, an AWS quirk, why a default exists). No banners or comments restating
the next line. Existing comments stay.

### T7 Ports and origins are fixed together
Server `127.0.0.1:3001` with every route under `/api`; client `127.0.0.1:3000`,
whose Vite proxy forwards `/api` to `API_TARGET` (default
`http://127.0.0.1:3001`) so the `SameSite=Strict` cookie stays same-origin.
`docker-compose.yaml`, the Makefile, `BETTER_AUTH_URL` and `vite.config.ts` repeat them — change
all together or none. Never add CORS or bind to `0.0.0.0` outside Docker.

### T8 Code wins over docs
`README.md` and `CLAUDE.md` can be stale. Trust the code; update docs only when
asked (`W1`).

### T9 Local secrets stay local
`server/.env` holds `ANTHROPIC_API_KEY`; `server/data/` holds `auth-secret`
(and `vault.json` / `audit.log` without a database). Never read, print, copy or commit either; `.env.example` is the
only env file to edit.
