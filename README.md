# Madlan API and local environment

Keep the two repositories side by side as `madlan-backend` and `madlan-frontend`. Use Docker Desktop with Compose 2.24.4+ and OpenSSL. Run these commands from the backend root. No host npm install is needed.

## First run

```sh
sh scripts/init-env.sh
docker compose config --quiet
docker compose up --build -d --wait
sh scripts/smoke.sh
```

The first command creates a private .env and refuses to replace it. Keep it for subsequent starts. Database passwords are set when a volume is initialized. Editing .env alone does not rotate them. The app role has no administrative privileges. No data import or AI calls are needed.

Open http://127.0.0.1:3000/ and http://127.0.0.1:3000/api/health. Only web is published. The [OpenAPI contract](openapi.json) describes a live SQL query and Redis ping. Expect 200 with ok, 200 with degraded when Redis is down, or 503 when PostgreSQL is down.

## Development

In a new shell in this directory run

```sh
export COMPOSE_FILE=compose.yaml:compose.dev.yaml
docker compose up --build -d --wait
sh scripts/smoke.sh
docker compose exec -T api sh -ec 'npm run lint && npm run typecheck && npm test'
docker compose exec -T web sh -ec 'npm run lint && npm run typecheck && npm test'
```

The dev project uses port 3001 and its own database volume. API src and frontend app are mounted read-only. Rebuild after changes to dependencies, tests or configuration. Run `docker compose stop` in the same shell to stop that stack without deleting data. Use `unset COMPOSE_FILE` to return to the production build on port 3000.

Run local checks before opening a PR into develop. CI builds each repository independently and runs tests without network access. The smoke script additionally checks both repositories together on the host.

For a deliberate interruption test run `sh scripts/recovery.sh` with the dev stack healthy. It stops and restarts only the dev Redis and PostgreSQL services and checks HTTP status transitions through Next.js.

Keep scripts/init-db.sh next to the Compose configuration under scripts/ when deploying. Compose fails early if this read-only initialization file is missing.
