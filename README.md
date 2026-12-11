# aws-automate

A local web app for managing your **AWS** and **Azure** accounts from one place. Google Cloud is next.

You add your cloud credentials once. The app works out what they are allowed to do, then gives you:

- a **dashboard** that shows only the services and buttons each account allows;
- **several accounts across clouds** behind one login: switch the active account from the sidebar, and every plan runs in the account it was prepared for;
- an **AI chat** that turns requests like "create a private storage account for logs" or "deploy github.com/me/app to Container Apps" into real `aws` or `az` CLI commands;
- a **terminal** per service and per resource, plus built-in **docs** at `/docs`.

Nothing changes in your cloud until you approve a plan that lists the exact commands.

| Cloud | Status | Credentials | CLI |
| --- | --- | --- | --- |
| AWS | Supported | IAM user access key | `aws` v2 |
| Azure | Supported | Service principal (tenant, subscription, client ID, secret) | `az` |
| Google Cloud | Planned | Service account | `gcloud` |

## Quick start (Docker)

```sh
cp server/.env.example server/.env     # set BETTER_AUTH_SECRET; add ANTHROPIC_API_KEY for the chat
make up                                # Postgres + server + client
open http://localhost:3000
```

On first launch you create your login (name, email, password), then add your first AWS or Azure account. Signing in with that password also unlocks the stored credentials.

`make logs` follows the logs and `make down` stops the stack.

### Development stack (`make full`)

```sh
make full          # hot-reloading server and client + Floci (local AWS emulator)
make full-logs
make full-down
make full-reset    # also deletes the database and Floci data
```

### Without Docker

You need Node 24, pnpm, Postgres (`DATABASE_URL` in `server/.env`) and the `aws`, `az`, `git` and `docker` CLIs on your PATH.

```sh
make install
cp server/.env.example server/.env
make dev           # server :3001, client :3000
```

## Docker images

Both Dockerfiles live at the repo root and build from it:

| File | Targets | Used by |
| --- | --- | --- |
| `Dockerfile` | `server`, `client` | `docker-compose.yaml` (`make up`) |
| `Dockerfile.dev` | `server-dev`, `client-dev` | `docker-compose.full.yaml` (`make full`) |

The server image includes git, the Docker CLI, AWS CLI v2 and the Azure CLI with the `containerapp` extension. See [docs/docker.md](docs/docker.md).

## Documentation

All documentation is plain markdown: this README plus the files in `docs/`. The app renders them at **<http://localhost:3000/docs>**, and edits show up without a rebuild.

- [Getting started](docs/getting-started.md)
- [AWS](docs/aws.md): IAM user setup, permission detection, services, ECS deploy, Floci
- [Azure](docs/azure.md): service principal setup, RBAC detection, services, Container Apps deploy
- [Google Cloud](docs/gcp.md): what is planned
- [Docker](docs/docker.md): images, stacks, ports
- [Security](docs/security.md): how credentials are stored and used
- [Architecture](docs/architecture.md): how the code is laid out and how to add a cloud

API reference (Swagger): <http://localhost:3001/docs>.

## How your credentials are protected

- **Encrypted at rest.** Every account's keys and secrets are encrypted together with AES-256-GCM, using a key derived with scrypt from your login password.
- **Decrypted only in memory.** **Lock**, sign-out or a server restart wipes them.
- **Local only.** The API listens on `127.0.0.1` and every call needs a Better Auth session cookie (`HttpOnly`, `SameSite=Strict`).
- **Never sent back out.** The browser only sees masked keys. CLI output is scrubbed before it reaches the UI, logs or the AI model. **The AI never sees your credentials.**
- **Audited.** Every executed write is recorded in the audit log.

Details in [docs/security.md](docs/security.md).

## Recommended setup

- **AWS**: a dedicated IAM user (never root keys) with only the policies you need, plus `iam:SimulatePrincipalPolicy` and `iam:GetUser` on itself for accurate permission detection. See [docs/aws.md](docs/aws.md).
- **Azure**: a dedicated service principal with a role on one subscription (`Reader` for a read-only dashboard, `Contributor` to make changes). See [docs/azure.md](docs/azure.md).

Without permission to read their own policies or role assignments, both clouds fall back to read probes and mark uncertain buttons with ⚠.

## Docker socket warning

The server container mounts `/var/run/docker.sock` so the GitHub → ECS deploy can build and push images with your machine's Docker. That gives the container root-level control of your Docker daemon. Fine for a tool only you run locally; don't run this stack anywhere shared.

## Limitations

- Single user (one login), local only; any number of AWS and Azure accounts.
- AWS: permanent IAM user keys only; temporary `ASIA…` keys are rejected. No load balancer for ECS deploys, so the public IP changes when the task restarts.
- Azure: service principals with a client secret only (no certificates or managed identities). No emulator; Azure accounts always use the real cloud.
- GitHub deploys support public repos with a `Dockerfile` at the root.
- Google Cloud is not supported yet.

## Development

```sh
make install   # dependencies for client and server
make test      # server unit + e2e tests, client tests
make lint
```

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the ground rules and the checks to run, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Basit
