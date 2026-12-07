---
title: Architecture
order: 60
---

# Architecture

```
browser ──► client (React, :3000) ──/api──► server (NestJS, :3001) ──► aws / az / git / docker
                                                 │
                                                 └──► Postgres (users, vault, chats, audit, snapshots)
```

## Server (`server/src`)

| Folder | Role |
| --- | --- |
| `auth/` | Better Auth login, app state (`setup`, `signed_out`, `locked`, `needs_account`, `unlocked`) and the global session guard |
| `vault/` | Encrypted accounts. Each account has a `provider` (`aws` or `azure`); Azure accounts also store tenant and subscription IDs |
| `aws/` | `CliRunner`: runs the CLIs with an isolated environment, signs Azure service principals in, scrubs output |
| `permissions/` | `catalog.ts` maps every service to view/create/edit/delete operations per cloud; IAM simulation for AWS, RBAC evaluation for Azure, read probes as a fallback |
| `actions/` | One registry for the dashboard and the chat. `definitions/` holds AWS actions; `definitions/azure/` holds Azure ones |
| `chat/` | Claude (or another `LlmClient`) with the actions as tools; writes stop at a plan |
| `terminal/` | One CLI command at a time: `aws` or `az` depending on the active account |
| `docs/` | Serves `docs/*.md` and `README.md` for the `/docs` page |

### Adding a cloud

1. Add the provider to `Provider` in `aws/types.ts` and its credential fields to the vault.
2. Teach `CliRunner` how to authenticate the new CLI without leaking the secret.
3. Add its services to `CATALOG` with `provider` set, and a permission strategy in `PermissionsService`.
4. Add actions under `actions/definitions/<cloud>/` with `service` ids from the catalog; `missingPermissions` hides them from accounts of other clouds.
5. Add a raw-command fallback and terminal rules.
6. On the client: the add-account form, service specs in `routes/services/$service/_lib/specs/`, and terminal suggestions.

## Client (`client/src`)

- TanStack Router folder routes: `/welcome`, `/setup`, `/login`, `/unlock`, `/onboarding`, `/`, `/services/$service`, `/settings/*`, `/docs`, `/docs/$slug`.
- TanStack Query for data, zustand for shared state, shadcn/ui + Tailwind 4 for UI.
- `/docs` renders markdown from the server with `react-markdown`; links to `*.md` files become in-app links.

## Docs

Everything on `/docs` is a markdown file: `README.md` plus `docs/*.md`. Add a page by adding a file; optional front matter sets its title and position:

```md
---
title: My page
order: 70
---
```
