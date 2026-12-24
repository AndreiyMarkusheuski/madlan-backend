#!/bin/sh
set -eu
umask 077
for_env() {
  for key in POSTGRES_PASSWORD REDIS_PASSWORD APP_PASSWORD; do
    value=$(openssl rand -hex 32) || return 1
    printf '%s=%s\n' "$key" "$value"
  done
}
values=$(for_env)
tmp=$(mktemp .env.XXXXXX)
trap 'rm -f "$tmp"' EXIT
printf '%s\n' "$values" > "$tmp"
ln "$tmp" .env
