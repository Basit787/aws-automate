FROM node:24-bookworm-slim

# Pinned: from 2.43 the CLI calls Athena's REST API, which Floci routes to S3 (NoSuchBucket "workgroups")
ARG AWS_CLI_VERSION=2.39.1

# git (clone repos), Docker CLI (build/push images via the host socket), AWS CLI v2
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl git gnupg unzip \
  && install -m 0755 -d /etc/apt/keyrings \
  && curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian bookworm stable" > /etc/apt/sources.list.d/docker.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends docker-ce-cli docker-buildx-plugin \
  && curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m)-${AWS_CLI_VERSION}.zip" -o /tmp/awscli.zip \
  && unzip -q /tmp/awscli.zip -d /tmp \
  && /tmp/aws/install \
  && rm -rf /tmp/aws /tmp/awscli.zip /var/lib/apt/lists/*

RUN npm install -g pnpm@12

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm prisma generate && pnpm build

ENV HOST=0.0.0.0 \
  PORT=3001 \
  DATA_DIR=/app/data
EXPOSE 3001
CMD ["sh", "-c", "pnpm prisma db push --skip-generate && node dist/main.js"]
