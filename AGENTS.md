# Madlan AI Recommendations

- Write documentation and presentation materials in English. The product uses Hebrew and RTL.
- When available, read ~/Documents/madlan/AGENTS.md and docs/{PRODUCT,TECHNICAL,ROADMAP,IMPLEMENTATION}.md in that workspace. Keep private assignment materials out of Git.
- Run `git status -sb` and `git worktree list`. Preserve existing changes and use only the current worktree. For each feature, update a clean develop with `git pull --ff-only origin develop` while on develop. Create feature/<name> from it and target develop in the PR. Publish branches, change access or delete volumes only when explicitly instructed.
- Follow TDD. Verify the expected failure, make the smallest passing change, refactor and rerun checks. Use fixtures and mocked APIs. Run lint, type checks, tests, builds and relevant Compose checks from the README. Update the local docs/AI-LOG.md when changing logic.
- Run the four services through Compose from madlan-backend alongside madlan-frontend. Layer compose.dev.yaml over compose.yaml for development. Keep secrets, CSV files, dumps, personal data and user text out of Git, logs and images. Never call paid APIs in automated tests.
- Fastify owns business logic. Validate inputs and outputs, and test with inject. Update openapi.json for HTTP changes and verify frontend compatibility. Keep Prisma schema and migrations in prisma/. Verify the target database before applying migrations. Never edit applied migrations.
- Send only the strategy and necessary form context to the model. For the MVP, the owner monitors AI spending manually; do not implement a budget ledger or automated spending cap. If PostgreSQL is unavailable, return a controlled search error and skip AI calls. Keep manual search available during Redis outages.
