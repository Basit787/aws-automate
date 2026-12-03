URLS := @echo "" && echo "  Frontend: http://localhost:3000" && echo "  API:      http://localhost:3001/api" && echo "  API docs: http://localhost:3001/docs" && echo ""

.PHONY: up down logs full full-down full-logs full-reset clean install build lint test dev

CLIENT       := client
SERVER       := server
COMPOSE      := docker compose -f docker-compose.yaml
COMPOSE_FULL := docker compose -f docker-compose.yaml -f docker-compose.full.yaml

up:
	$(COMPOSE) up -d --build
	$(URLS)
	@echo "  Postgres: 127.0.0.1:5432" && echo ""

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

# standard stack + Ollama as the chatbot model
full:
	$(COMPOSE_FULL) up -d --build
	$(URLS)
	@echo "  Ollama:   http://localhost:11434" && echo "  Floci:    http://localhost:4566 (in the app: endpoint http://floci:4566, keys test/test)" && echo ""

full-down:
	$(COMPOSE_FULL) down

full-logs:
	$(COMPOSE_FULL) logs -f

# drops the database and downloaded models (all data)
full-reset:
	$(COMPOSE_FULL) down -v

clean:
	rm -rf $(CLIENT)/node_modules $(CLIENT)/dist $(CLIENT)/.tanstack $(CLIENT)/.vite
	rm -rf $(SERVER)/node_modules $(SERVER)/dist $(SERVER)/coverage
	find . -name node_modules -prune -o \( -name '*.tsbuildinfo' -o -name '*.log' -o -name '.DS_Store' \) -type f -print -exec rm -f {} +

install:
	cd $(CLIENT) && pnpm install
	cd $(SERVER) && pnpm install && pnpm prisma generate

build:
	cd $(CLIENT) && pnpm build
	cd $(SERVER) && pnpm prisma generate && pnpm build

lint:
	cd $(CLIENT) && pnpm lint
	cd $(SERVER) && pnpm lint

test:
	cd $(SERVER) && pnpm test && pnpm test:e2e
	cd $(CLIENT) && pnpm test

dev:
	$(URLS)
	(cd $(SERVER) && pnpm start:dev) & (cd $(CLIENT) && pnpm dev) & wait
