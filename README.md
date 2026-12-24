# Madlan API and local environment

Keep the two repositories side by side as `madlan-backend` and `madlan-frontend`. Use Docker Desktop with Compose 2.24.4+ and OpenSSL. Run these commands from the backend root. No host npm install is needed.

## Backend structure

Fastify handles CSV uploads using a service with an injected insert function. Tests can pass fixture data and substitute probes or a save function without starting a network listener.

| Location | Responsibility |
|---|---|
| `src/server.ts` | Read configuration, start the server and close resources on shutdown. |
| `src/app.ts` | Assemble Fastify, wire services and register routes. |
| `src/routes/` | Register endpoints, multipart limits and error handlers. |
| `src/controllers/` | Validate upload envelopes, invoke services and map results and errors to HTTP responses. |
| `src/services/` | Coordinate use cases, including readiness and deal import. |
| `src/domain/` | Keep deal eligibility, feature matching and comparison arithmetic independent of I/O. |
| `src/import/` | Parse CSV, normalize fields, select unique deals and report row errors. |
| `src/infrastructure/` | Implement PostgreSQL and Redis probes and Prisma inserts. |
| `src/utils/` | Share general utilities such as deadlines. Keep CSV helpers with the importer. |

For a new API operation, define the contract in OpenAPI and register the route in `app.ts`. Put business decisions in a service or domain function. Supply database operations through the service's dependency parameters. ESLint checks direct imports across these boundaries.

## First run and data updates


Run `sh scripts/init-env.sh` once if .env does not exist. Keep the generated credentials for the lifetime of the volume. Editing .env does not rotate them. Select development with the following exports. For a production build use `export COMPOSE_FILE=compose.yaml` instead of the first line.

```sh
export COMPOSE_FILE=compose.yaml:compose.dev.yaml
export JOB_FILES="$COMPOSE_FILE:compose.jobs.yaml"
docker compose config --quiet
docker compose build api web
COMPOSE_FILE="$JOB_FILES" docker compose build job
docker compose up -d --wait postgres redis
docker compose ps
docker compose exec -T postgres psql -U postgres -d madlan -c 'SELECT current_database(), current_user'
```

Check the project name and database before deploying migrations. Development uses madlan-dev on web port 3001 and publishes PostgreSQL only on `127.0.0.1:5433`; the production build uses madlan on web port 3000 and does not publish PostgreSQL. Each has a separate volume. Containers use `postgres:5432`; host tools such as Prisma Studio use `127.0.0.1:5433`. Use the job configuration only for one-off migration commands. The job receives migration credentials. The API role can read and insert deals. The migration keeps existing deals and removes the version tables. It stops if more than one historical dataset exists.

For Prisma CLI or Studio running directly on macOS, set `DATABASE_URL` to the host address first. Use the `APP_PASSWORD` value from `.env`:

```sh
export DATABASE_URL='postgresql://madlan_app:<APP_PASSWORD>@127.0.0.1:5433/madlan?connection_limit=5&connect_timeout=2&pool_timeout=2'
npx prisma studio
```

Replace `<APP_PASSWORD>` with the local value; do not commit it. The API's Compose environment continues to use the internal `postgres:5432` address.

```sh
COMPOSE_FILE="$JOB_FILES" docker compose run --rm --no-deps job npm run db:deploy
docker compose up -d --wait
sh scripts/smoke.sh
```

## Upload test deals in Postman

Import [the Postman collection](madlan.postman_collection.json) and select the CSV file on your computer. Alternatively, create a POST request to `http://127.0.0.1:3001/api/deals/import`. Choose **Body → form-data**, add the key `file`, change its type to **File**, select one UTF-8 CSV up to 2 MiB and send. Postman sets the multipart boundary automatically. Keep the CSV outside both repositories.

Only the development override enables this route. Keep it local. Requests with an Origin header are rejected. The normal demo configuration does not expose the upload endpoint. The health check accepts an empty migrated table so the first upload can go through the web proxy.

A successful request returns 200 even when individual rows are rejected. `inserted` counts new deals. `existing` counts candidate IDs already in PostgreSQL, including changed records. Existing rows are never overwritten. `duplicateRows` counts extra identical valid records within the file. Conflicting records with the same ID are all excluded. The response includes `errors` with logical CSV record numbers (header 1, blank lines skipped), invalid column names and the code `conflictingDealId`. Each rejected record counts once in `excludedRows`. The report contains no input values. A malformed file returns 400, an oversized file 413, a non-multipart request 415 and a failed database write 503. See [OpenAPI](openapi.json).

## Development checks

```sh
docker compose exec -T api sh -ec 'npm run lint && npm run typecheck && npm test'
docker compose exec -T web sh -ec 'npm run lint && npm run typecheck && npm test'
```

For the storage test use only the development project. Create madlan_test once with `docker compose exec -T postgres createdb -U postgres madlan_test`. Run the following with the development exports above.

```sh
COMPOSE_FILE="$JOB_FILES" docker compose run --rm --no-deps job sh -ec '
  export TEST_DATABASE_URL="$(echo "$DATABASE_URL" | sed "s@/madlan?@/madlan_test?@")"
  export DATABASE_URL="$TEST_DATABASE_URL"
  node -e "if (new URL(process.env.DATABASE_URL).pathname !== \"/madlan_test\") process.exit(1)"
  npm run db:deploy && ./node_modules/.bin/tsx --test test/storage.test.ts'
```

Rebuild after changes to dependencies, tests, scripts or configuration. Run `docker compose stop` to stop the selected stack without deleting data.

Run local checks before opening a PR into develop. CI builds each repository independently and runs tests without network access. The smoke script additionally checks both repositories together on the host.

For a deliberate interruption test run `sh scripts/recovery.sh` with the dev stack healthy. It stops and restarts only the dev Redis and PostgreSQL services and checks HTTP status transitions through Next.js.

Keep scripts/init-db.sh next to the Compose configuration under scripts/ when deploying. Compose fails early if this read-only initialization file is missing.
