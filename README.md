# aws-automate

A local web app for managing your AWS account. You give it an access key and a
secret key. It works out what those keys are allowed to do, then gives you:

- a **dashboard** showing only the services and buttons your keys allow;
- **several AWS accounts** behind one login: switch the active account from the
  header, and every plan runs in the account it was prepared for;
- an **AI chatbot** (a hosted model through the Anthropic API, or a local Ollama model) that turns requests like "create a private bucket for
  logs" or "deploy github.com/me/app to ECS" into AWS CLI commands.

Nothing changes in AWS until you approve a plan that lists the exact commands.

## Quick start (Docker)

```sh
cp server/.env.example server/.env     # add ANTHROPIC_API_KEY (or use make full for Ollama)
make up                                # Postgres + server + client (or: docker compose up)
open http://localhost:3000
```

On first launch you create your login (name, email, password) and add the first
AWS account. Signing in with that password also unlocks the stored keys; add
more accounts under Settings.

`make down` stops the stack and `make logs` follows the logs.

## Full local stack (`make full`)

`make full` adds **Ollama** (the chatbot runs locally, no Anthropic key needed)
and **Floci**, a local AWS emulator. To use Floci, add an account with endpoint
`http://floci:4566` and keys `test` / `test`. Stop any other Floci on port 4566 first.
  The default model is `qwen2.5:3b` (about 2 GB, downloaded on first start); override it with `OLLAMA_MODEL=… make full`, e.g. `qwen2.5:7b` for better answers if you have the memory.

```sh
make full          # first run downloads the model (several GB)
make full-logs     # follow logs
make full-down     # stop
make full-reset    # stop and delete the database and models
```

On macOS, Ollama (the small `alpine/ollama` image) runs on the CPU (Docker can't use the Apple GPU),
so replies are slower than native Ollama. The 3B default runs on an M4 Mac mini or
any recent laptop with about 4 GB free for Docker.

Ollama is reachable at `127.0.0.1:11434`.

Both stacks run Postgres (`127.0.0.1:5432`), which stores your login and sessions,
the encrypted keys of every account, chat history, an audit table of every
executed AWS write, and permission snapshots. The schema is applied with
`prisma db push` each time the server starts.

## Running without Docker

You need Node 24, pnpm, Postgres (set `DATABASE_URL` in `server/.env`), and the `aws`, `git` and `docker` CLIs on your PATH.

```sh
make install
cp server/.env.example server/.env
make dev                               # server :3001, client :3000
```

## How your keys are protected

- **Encrypted at rest.** All accounts' keys are encrypted together with
  AES-256-GCM. The encryption key is derived with scrypt from your login
  password, which is only stored as a Better Auth hash.
- **Decrypted only in memory.** The keys are decrypted into the server's memory
  when you sign in. **Lock**, sign-out or a server restart wipes them.
- **Not exposed to other sites or the network.** The API listens only on
  `127.0.0.1`, and every call needs a Better Auth session cookie (`HttpOnly`,
  `SameSite=Strict`).
- **Never sent back out.** The browser only ever sees the masked key
  (`AKIA••••WXYZ`). AWS CLI output is scrubbed of keys before it reaches the
  UI, the logs or the AI model. **The AI never sees your credentials.**
- **Audited.** Every executed write is appended to `server/data/audit.log`.

## Recommended IAM setup

Use a dedicated IAM user, not your root account. Give it only the permissions
you want the app to use. For accurate permission detection, also allow
`iam:SimulatePrincipalPolicy` and `iam:GetUser` on the user itself. Without
them, the app guesses permissions from read-only probe calls and marks
uncertain buttons with ⚠.

## Docker socket warning

The server container mounts `/var/run/docker.sock` so the GitHub → ECS deploy
can build and push images on your machine's Docker. That gives the container
root-level control of your Docker daemon. This is acceptable for a tool only
you run locally; don't run this stack anywhere shared.

## Limitations (v1)

- Single user (one login), local only; many AWS accounts.
- Permanent IAM user keys only; temporary `ASIA…` keys are rejected.
- Every service has a page with its resources, a View dialog and a per-resource
  AWS CLI terminal; built-in forms exist for S3, EC2, Lambda and ECS.
- GitHub deploy supports public repos with a `Dockerfile` at the root.
- There is no load balancer, so the deployed app's public IP changes if its
  task restarts.

## Development

```sh
make install   # dependencies for client and server
make test      # server unit + e2e tests, client tests
make lint
```

API docs (Swagger): http://localhost:3001/docs.
