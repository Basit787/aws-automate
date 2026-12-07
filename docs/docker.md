---
title: Docker
order: 40
---

# Docker

Two Dockerfiles at the repo root build every image. Both use the repo root as the build context so the server can include `docs/` and `README.md`.

| File | Targets | Used by |
| --- | --- | --- |
| `Dockerfile` | `server`, `client` | `docker-compose.yaml` (`make up`) |
| `Dockerfile.dev` | `server-dev`, `client-dev` | `docker-compose.full.yaml` (`make full`) |

## Production stack: `make up`

```sh
cp server/.env.example server/.env
make up          # docker compose up -d --build
make logs
make down
```

- **server** (`Dockerfile` target `server`): Node 24 with git, the Docker CLI, AWS CLI v2 and the Azure CLI (with the `containerapp` extension). It builds the NestJS app, applies the Prisma schema with `prisma db push` on start, and listens on `127.0.0.1:3001`. A health check calls `/api/docs`.
- **client** (`Dockerfile` target `client`): builds the React app and serves it with `vite preview` on `127.0.0.1:3000`, proxying `/api` to the server so the session cookie stays same-origin.
- **postgres**: Postgres 17 on `127.0.0.1:5432`.

`docs/` and `README.md` are also mounted read-only into the server, so documentation edits appear on `/docs` without a rebuild.

Build one image by hand:

```sh
docker build --target server -t aws-automate-server .
docker build --target client -t aws-automate-client .
```

## Development stack: `make full`

```sh
make full        # Postgres + hot-reloading server and client + Floci
make full-logs
make full-down
make full-reset  # also deletes the database and Floci data
```

`docker-compose.full.yaml` layers on top of `docker-compose.yaml`:

- **server** is built from `Dockerfile.dev` (`server-dev`) with the same CLIs, `./server` bind-mounted and `nest start --watch` running. Dependencies stay in the image through an anonymous `node_modules` volume.
- **client** is built from `Dockerfile.dev` (`client-dev`) with `./client` bind-mounted and `vite dev` running.
- **floci** is a local AWS emulator on `127.0.0.1:4566`. Add an AWS account with endpoint `http://floci:4566` and keys `test` / `test`. Stop any other service on port 4566 first.

## Without Docker: `make dev`

You need Node 24, pnpm, a Postgres in `DATABASE_URL`, and `aws`, `az`, `git` and `docker` on your PATH. For Container Apps also run `az extension add --name containerapp`.

```sh
make install
cp server/.env.example server/.env
make dev         # server :3001, client :3000
```

## Docker socket warning

The server mounts `/var/run/docker.sock` so the GitHub → ECS deploy can build and push images with your machine's Docker. That gives the container root-level control of your Docker daemon. Fine for a tool only you run locally; never run this stack on a shared host.

## Ports

Everything binds to `127.0.0.1` only: client `3000`, API `3001`, Postgres `5432`, Floci `4566`. Do not publish these ports on other interfaces: the API holds decrypted cloud credentials while unlocked.
