# Production images for aws-automate, built from the repo root so the server can serve docs/ and README.md.
#   docker build --target server -t aws-automate-server .
#   docker build --target client -t aws-automate-client .
# docker-compose.yaml builds both targets (`make up`).

ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS base
RUN npm install -g pnpm@12

# ---------- server ----------
FROM base AS server-deps
WORKDIR /app
COPY server/package.json server/pnpm-lock.yaml server/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM server-deps AS server-build
COPY server/ ./
RUN pnpm prisma generate && pnpm build

# CLIs the server drives: git, Docker (build/push via the host socket), AWS CLI v2, Azure CLI
FROM base AS cloud-clis
# Pinned: from 2.43 the AWS CLI calls Athena's REST API, which Floci routes to S3 (NoSuchBucket "workgroups")
ARG AWS_CLI_VERSION=2.39.1
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git gnupg unzip lsb-release \
  && install -m 0755 -d /etc/apt/keyrings \
  && curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian bookworm stable" > /etc/apt/sources.list.d/docker.list \
  && curl -fsSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /etc/apt/keyrings/microsoft.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/microsoft.gpg] https://packages.microsoft.com/repos/azure-cli/ bookworm main" > /etc/apt/sources.list.d/azure-cli.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends docker-ce-cli docker-buildx-plugin azure-cli \
  && curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m)-${AWS_CLI_VERSION}.zip" -o /tmp/awscli.zip \
  && unzip -q /tmp/awscli.zip -d /tmp \
  && /tmp/aws/install \
  && rm -rf /tmp/aws /tmp/awscli.zip /var/lib/apt/lists/*
# extensions live outside any HOME: the server gives every Azure account its own config dir
ENV AZURE_EXTENSION_DIR=/opt/az-extensions
RUN az extension add --name containerapp --only-show-errors

FROM cloud-clis AS server
WORKDIR /app
COPY --from=server-build /app ./
COPY docs/ /app/docs/
COPY README.md /app/README.md
ENV HOST=0.0.0.0 \
  PORT=3001 \
  DATA_DIR=/app/data \
  DOCS_DIR=/app/docs \
  README_PATH=/app/README.md
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/docs').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "pnpm prisma db push --skip-generate && node dist/main.js"]

# ---------- client ----------
FROM base AS client-deps
WORKDIR /app
COPY client/package.json client/pnpm-lock.yaml client/pnpm-workspace.yaml client/.npmrc ./
RUN pnpm install --frozen-lockfile

FROM client-deps AS client-build
COPY client/ ./
RUN pnpm build

# `vite preview` serves the built app and proxies /api to API_TARGET (same origin keeps the SameSite=Strict cookie)
FROM base AS client
WORKDIR /app
COPY --from=client-build /app ./
ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["pnpm", "exec", "vite", "preview", "--port", "3000", "--strictPort"]
