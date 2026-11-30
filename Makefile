.PHONY: up down clean install build lint

CLIENT  := client
SERVER  := server
COMPOSE := docker compose -f docker-compose.yaml

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

clean:
	rm -rf $(CLIENT)/node_modules $(CLIENT)/dist $(CLIENT)/.tanstack $(CLIENT)/.vite
	rm -rf $(SERVER)/node_modules $(SERVER)/dist $(SERVER)/coverage
	find . -name node_modules -prune -o \( -name '*.tsbuildinfo' -o -name '*.log' -o -name '.DS_Store' \) -type f -print -exec rm -f {} +

install:
	cd $(CLIENT) && pnpm install
	cd $(SERVER) && pnpm install

build:
	cd $(CLIENT) && pnpm build
	cd $(SERVER) && pnpm build

lint:
	cd $(CLIENT) && pnpm lint
	cd $(SERVER) && pnpm lint
