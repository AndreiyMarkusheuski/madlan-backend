#!/bin/sh
# Interrupt only the isolated dev services. Run after the dev smoke test.
set -eu
export COMPOSE_PROJECT_NAME=madlan-dev
export COMPOSE_FILE=compose.yaml:compose.dev.yaml
sh scripts/smoke.sh
url=http://127.0.0.1:3001/api/health
wait_for_status() {
  i=0
  until docker compose exec -T web node -e '
    const expected = process.argv[2]
    fetch(process.argv[1], {signal: AbortSignal.timeout(5000)}).then(async response => {
      const body = await response.json()
      if (response.status !== Number(process.argv[3]) || body.status !== expected) process.exit(1)
      console.log(response.status, body)
    }).catch(() => process.exit(1))
  ' http://127.0.0.1:3000/api/health "$1" "$2"; do
    i=$((i + 1))
    [ "$i" -lt 20 ] || { echo "Timeout waiting for $1 at $url" >&2; return 1; }
    sleep 1
  done
}
trap 'docker compose start postgres redis' EXIT
docker compose stop redis
wait_for_status degraded 200
sleep 3
docker compose start redis
wait_for_status ok 200
docker compose stop postgres
wait_for_status unavailable 503
docker compose start postgres
wait_for_status ok 200
trap - EXIT
