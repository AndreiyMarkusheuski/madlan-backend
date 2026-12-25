
# Madlan — Real Estate Recommendations API

A real estate search and recommendation backend combining
deterministic property ranking, historical market comparisons,
and AI-assisted personalization.

The application uses historical transaction data and mock listings
for demonstration purposes. It does not provide verified current
property offers or guarantee investment returns.

## Technology stack

- Node.js and TypeScript
- Fastify
- PostgreSQL
- Prisma ORM
- Redis
- DeepSeek API
- Zod
- Docker Compose

The frontend is maintained in a separate Next.js repository.

## Architecture

```text
                    Browser
                       |
                    Next.js
                       |
                    Fastify
                   /   |   \
          PostgreSQL Redis DeepSeek
```

Next.js provides the user interface and proxies API requests.
Fastify owns validation, business logic, ranking, caching,
and AI integration.

PostgreSQL stores historical transactions, mock listings,
and precomputed market benchmarks.

Redis caches search results and recommendations independently.

DeepSeek personalizes recommendations when the user provides
natural-language preferences.

## Repository structure

| Location | Responsibility |
|---|---|
| `src/config/` | Application configuration and business constants |
| `src/controllers/` | HTTP request validation and response handling |
| `src/routes/` | API routes and rate limits |
| `src/services/` | Business logic and use cases |
| `src/services/deep-seek/` | AI provider integration |
| `src/repositories/` | Database access |
| `src/schemas/` | Runtime validation and API contracts |
| `src/helpers/` | Pure transformations and normalization |
| `src/plugins/` | Fastify infrastructure integrations |
| `src/types/` | Shared TypeScript types |
| `src/utils/` | General-purpose utilities |
| `prisma/` | Database schema and migrations |
| `test/` | Automated tests |
| `scripts/` | Environment and deployment utilities |

## Data model

The application uses two main database entities.

### Deal

Historical real estate transactions used as market evidence.

### Listing

Mock property listings used for search and recommendations.

Each listing stores precomputed historical comparison data:

- Comparison score
- Median historical price per square meter
- Number of comparable transactions
- Comparison period
- Comparable transaction identifiers
- Reason when comparison is unavailable

Benchmarks are rebuilt automatically when either CSV import
inserts new records.

Data insertion and benchmark rebuilding run within the same
database transaction. Search caches are invalidated after
a successful commit.

Existing records are not overwritten by repeated imports.

## Property ranking

Property scores are calculated by the backend on a scale
from 0 to 100.

The ranking uses two components:

- Price score: comparison with matching listings.
- Comparison score: comparison with historical neighborhood
  transactions.

For filtered searches with both components available:

```text
Score = Price Score * 0.7 + Comparison Score * 0.3
```

Without active filters, historical comparison is prioritized.

If only one component is available, the backend uses that
component. If neither component is available, the score is null.

Historical comparison considers comparable properties by city,
neighborhood, property type, and room count.

At least three comparable historical transactions are required.

AI does not calculate or modify property scores.

## Search and recommendations

The application exposes two independent search operations.

### Listing results

`POST /api/listings/results`

Returns ranked and paginated listings matching the selected filters.

All filters are optional. An empty request object returns
the initial search results using default pagination.

This operation does not invoke AI.

### Recommendations

`POST /api/listings/recommendations`

Returns up to three scored properties with a recommendation
rank and explanation.

Without a strategy, the backend returns deterministic
recommendations.

With a strategy, DeepSeek receives up to 100 scored candidates
and selects properties according to the user's preferences.

The backend validates the returned identifiers and preserves
the original property data and scores.

Recommendation explanations are requested in Hebrew.

| Status | Meaning |
|---|---|
| `default` | Deterministic recommendations without AI |
| `success` | Personalized AI recommendations |
| `fallback` | Deterministic recommendations after AI failure |
| `skipped` | No scored candidates available |

AI failures do not prevent ordinary property search.

## Caching

Search results and recommendations use independent Redis caches.

- Pagination reuses cached ranked listings.
- Strategy changes affect only recommendation cache lookups.
- Concurrent identical requests share an in-flight operation.
- Successful data imports invalidate both caches.
- AI failure responses are not cached.
- Search remains available when Redis is unavailable.

## Local setup

Keep both repositories side by side:

```text
workspace/
  madlan-backend/
  madlan-frontend/
```

Requirements:

- Docker with Docker Compose 2.24.4+
- OpenSSL
- DeepSeek API key for personalized recommendations

A host Node.js installation is not required for Docker-based
execution.

Run all following commands from the backend repository root.

### Initialize environment

Run once if `.env` does not exist:

```sh
sh scripts/init-env.sh
```

Keep generated database and Redis credentials for the lifetime
of their respective volumes.

Editing `.env` does not rotate existing database credentials.

Configure the DeepSeek API key and model in the local environment.
Never commit API keys or database passwords.

### Select development environment

```sh
export COMPOSE_FILE=compose.yaml:compose.dev.yaml
export JOB_FILES="$COMPOSE_FILE:compose.jobs.yaml"
```

For the production configuration, use:

```sh
export COMPOSE_FILE=compose.yaml
export JOB_FILES="$COMPOSE_FILE:compose.jobs.yaml"
```

### Build containers

```sh
docker compose config --quiet
docker compose build api web

COMPOSE_FILE="$JOB_FILES" docker compose build job
```

### Start infrastructure

```sh
docker compose up -d --wait postgres redis
docker compose ps
```

Verify the database before applying migrations:

```sh
docker compose exec -T postgres psql \
  -U postgres \
  -d madlan \
  -c 'SELECT current_database(), current_user'
```

### Apply database migrations

```sh
COMPOSE_FILE="$JOB_FILES" \
  docker compose run --rm --no-deps job npm run db:deploy
```

The migration job uses separate database credentials.

The runtime API uses a restricted database role.

### Start application

```sh
docker compose up -d --wait
sh scripts/smoke.sh
```

## Environment isolation

| Setting | Development | Production |
|---|---|---|
| Compose project | `madlan-dev` | `madlan` |
| Web port | `3001` | `3000` |
| PostgreSQL host port | `127.0.0.1:5433` | Not published |
| CSV imports | Enabled | Disabled |
| Database volume | Separate | Separate |

Containers access PostgreSQL through `postgres:5432`.

Only the development configuration publishes PostgreSQL
for local development tools.

## Import demonstration data

CSV import endpoints are enabled only in development.

Use the included [Postman collection](madlan.postman_collection.json).

### Import historical transactions

```sh
curl -X POST \
  http://127.0.0.1:3001/api/deals/import \
  -F 'file=@/path/to/deals.csv'
```

### Import mock listings

```sh
curl -X POST \
  http://127.0.0.1:3001/api/listings/import \
  -F 'file=@/path/to/listings.csv'
```

Import historical transactions first, followed by mock listings.

Both import operations accept multipart uploads using
the `file` field.

Benchmarks are rebuilt automatically after successful insertion,
regardless of which dataset is imported first.

Import responses include inserted, existing, duplicate,
and excluded row counts, together with validation errors.

A successful import may contain rejected individual rows.

Existing identifiers are skipped rather than overwritten.

Keep source CSV files outside the repositories.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Dependency health |
| POST | `/api/deals/import` | Historical transaction import |
| POST | `/api/listings/import` | Mock listing import |
| POST | `/api/listings/results` | Ranked listing search |
| POST | `/api/listings/recommendations` | Property recommendations |

See [OpenAPI documentation](openapi.json) for request
and response contracts.

### Example: initial search

```sh
curl -X POST \
  http://127.0.0.1:3001/api/listings/results \
  -H 'Content-Type: application/json' \
  -d '{}'
```

### Example: filtered search

```sh
curl -X POST \
  http://127.0.0.1:3001/api/listings/results \
  -H 'Content-Type: application/json' \
  -d '{
    "city": "חולון",
    "propertyTypes": ["דירה"],
    "rooms": [3, 3.5, 4],
    "maxPriceNis": 3000000,
    "page": 1,
    "pageSize": 20
  }'
```

### Example: personalized recommendations

```sh
curl -X POST \
  http://127.0.0.1:3001/api/listings/recommendations \
  -H 'Content-Type: application/json' \
  -d '{
    "city": "חולון",
    "maxPriceNis": 3000000,
    "strategy": "עדיפות לחניה, מעלית ומרפסת"
  }'
```

## Development checks

With local Node.js dependencies installed:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Alternatively, run checks inside the development container:

```sh
docker compose build api

docker compose exec -T api \
  sh -ec 'npm run lint && npm run typecheck && npm test'
```

Recreate the API container after rebuilding its image
when testing updated dependencies, tests, or configuration.

Automated tests use fixtures and mocked dependencies.
They do not require a live DeepSeek API connection.

Run the smoke script against a healthy Compose stack:

```sh
sh scripts/smoke.sh
```

Use the recovery script only for deliberate dependency
interruption testing in development:

```sh
sh scripts/recovery.sh
```

## Security and reliability

- Restricted runtime database credentials.
- Separate migration credentials.
- Development-only CSV imports.
- Request validation and rate limiting.
- Strict AI response validation.
- AI request timeouts and deterministic fallback.
- No automatic retries of failed AI requests.
- Secrets excluded from version control.
- Internal API and Redis ports are not publicly exposed.

## Stop the application

```sh
docker compose stop
```

This stops the selected environment without deleting its data.

Do not remove database volumes unless an intentional data reset
is required.

## Demonstration limitations

- Listings are mock data derived from historical transactions.
- Historical prices may not reflect current market conditions.
- Recommendations are limited to the available dataset.
- AI explanations may contain inaccuracies.
- Property scores are comparative indicators, not forecasts
  of investment performance.
