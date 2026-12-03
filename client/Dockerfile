FROM node:24-bookworm-slim

RUN npm install -g pnpm@12

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .

ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["pnpm", "dev"]
