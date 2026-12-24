#!/bin/sh
set -eu
# Run from madlan-backend with the same COMPOSE_FILE and COMPOSE_PROJECT_NAME as up.
dc() { docker compose "$@"; }
for service in postgres redis api web; do
  id=$(dc ps -q "$service")
  test -n "$id" || { echo "$service is not running" >&2; exit 1; }
  test "$(docker inspect -f '{{.State.Health.Status}}' "$id")" = healthy
  if [ "$service" != web ]; then
    ports=$(docker port "$id")
    test -z "$ports"
  fi
done
address=$(dc port web 3000)
case "$address" in 127.0.0.1:*) ;; *) exit 1 ;; esac
html=$(curl -fsS --max-time 30 "http://$address/")
echo "$html" | grep -q 'lang="he"'
echo "$html" | grep -q 'dir="rtl"'
printf '%s' "$html" | grep -Eq '<meta name="robots" content="[^"]*noindex' || { echo "Missing noindex" >&2; exit 1; }
body=$(curl -fsS --max-time 10 "http://$address/api/health")
dc exec -T web node -e '
const assert = require("node:assert/strict")
const expected = {status:"ok", postgres:"up", redis:"up"}
assert.deepEqual(JSON.parse(process.argv[1]), expected)
fetch("http://api:4000/api/health", {signal: AbortSignal.timeout(5000)})
  .then(async r => { assert.equal(r.status, 200); assert.deepEqual(await r.json(),expected) })
  .catch(e => { console.error(e); process.exitCode = 1 })
' "$body"
echo "PASS $address: Hebrew RTL, proxy, internal API, PostgreSQL, Redis and port isolation"
