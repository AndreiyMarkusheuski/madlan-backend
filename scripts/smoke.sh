#!/bin/sh

set -eu

dc() {
  docker compose "$@"
}

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

address=$(dc port web 3000)

case "$address" in
  127.0.0.1:3000)
    environment=production
    ;;
  127.0.0.1:3001)
    environment=development
    ;;
  *)
    fail "Unexpected web address: $address"
    ;;
esac

echo "Checking $environment environment"

# Container health and port isolation.

for service in postgres redis api web; do
  id=$(dc ps -q "$service")

  test -n "$id" || fail "$service is not running"

  health=$(docker inspect \
    -f '{{.State.Health.Status}}' "$id")

  test "$health" = healthy \
    || fail "$service is not healthy: $health"

  ports=$(docker port "$id")

  case "$service" in
    web)
      test "$ports" = "3000/tcp -> $address" \
        || fail "Unexpected web ports: $ports"
      ;;

    postgres)
      if [ "$environment" = development ]; then
        test "$ports" = "5432/tcp -> 127.0.0.1:5433" \
          || fail "Unexpected PostgreSQL ports: $ports"
      else
        test -z "$ports" \
          || fail "PostgreSQL must not expose host ports"
      fi
      ;;

    *)
      test -z "$ports" \
        || fail "$service must not expose host ports"
      ;;
  esac

  echo "PASS: $service health and port isolation"
done

base_url="http://$address"

# Frontend.

html=$(curl -fsS --max-time 30 "$base_url/")

printf '%s' "$html" | grep -q 'lang="he"' \
  || fail "Missing Hebrew language"

printf '%s' "$html" | grep -q 'dir="rtl"' \
  || fail "Missing RTL direction"

printf '%s' "$html" |
  grep -Eq '<meta name="robots" content="[^"]*noindex' \
  || fail "Missing noindex"

echo "PASS: frontend language, direction and robots metadata"

# Public health endpoint.

health_body=$(curl -fsS \
  --max-time 10 \
  "$base_url/api/health")

# Search without filters.

results_body=$(curl -fsS \
  --max-time 30 \
  -X POST \
  -H 'Content-Type: application/json' \
  -d '{}' \
  "$base_url/api/listings/results")

# Default recommendations without AI.

recommendations_body=$(curl -fsS \
  --max-time 30 \
  -X POST \
  -H 'Content-Type: application/json' \
  -d '{}' \
  "$base_url/api/listings/recommendations")

# Validate response contracts.

dc exec -T web node -e '
const assert = require("node:assert/strict");

const health = JSON.parse(process.argv[1]);
const results = JSON.parse(process.argv[2]);
const recommendations = JSON.parse(process.argv[3]);

const expectedHealth = {
  status: "ok",
  postgres: "up",
  redis: "up",
};

async function main() {
  assert.deepEqual(health, expectedHealth);

  const internalHealth = await fetch(
    "http://api:4000/api/health",
    { signal: AbortSignal.timeout(5000) },
  );

  assert.equal(internalHealth.status, 200);
  assert.deepEqual(
    await internalHealth.json(),
    expectedHealth,
  );

  console.log("PASS: public and internal health endpoints");

  assert.equal(results.dataType, "mock_historical");
  assert.equal(typeof results.searchId, "string");
  assert.ok(results.searchId.length > 0);

  assert.ok(Number.isInteger(results.matchingCount));
  assert.ok(results.matchingCount >= 0);

  assert.equal(results.page, 1);
  assert.equal(results.pageSize, 20);

  assert.ok(Array.isArray(results.listings));

  assert.equal(
    results.listings.length,
    Math.min(results.matchingCount, results.pageSize),
  );

  console.log("PASS: listing results endpoint");

  assert.equal(
    recommendations.dataType,
    "mock_historical",
  );

  assert.equal(
    recommendations.searchId,
    results.searchId,
  );

  assert.equal(
    recommendations.matchingCount,
    results.matchingCount,
  );

  assert.ok(
    ["default", "skipped"].includes(
      recommendations.status,
    ),
  );

  assert.equal(recommendations.wishesApplied, false);
  assert.equal(recommendations.notice, null);

  assert.ok(
    Array.isArray(recommendations.recommendations),
  );

  assert.ok(
    recommendations.recommendations.length <= 3,
  );

  if (recommendations.status === "skipped") {
    assert.equal(
      recommendations.recommendations.length,
      0,
    );
  } else {
    assert.ok(
      recommendations.recommendations.length > 0,
    );
  }

  const listingIds = new Set();

  recommendations.recommendations.forEach(
    (listing, index) => {
      assert.equal(listing.rank, index + 1);

      assert.equal(typeof listing.listingId, "string");
      assert.ok(!listingIds.has(listing.listingId));

      listingIds.add(listing.listingId);

      assert.equal(typeof listing.reason, "string");
      assert.ok(listing.reason.trim().length > 0);

      assert.equal(typeof listing.score, "number");
      assert.ok(listing.score >= 0);
      assert.ok(listing.score <= 100);
    },
  );

  console.log("PASS: default recommendations endpoint");
  console.log(`Matching listings: ${results.matchingCount}`);
  console.log(`Recommendation status: ${recommendations.status}`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
' "$health_body" "$results_body" "$recommendations_body"

echo "PASS: all smoke checks completed for $environment"