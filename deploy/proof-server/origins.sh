#!/usr/bin/env bash
# Write origins.caddy from ALLOWED_ORIGINS in .env: one "not header Origin <origin>" per app.
set -euo pipefail
cd "$(dirname "$0")"
# shellcheck disable=SC1091
. ./.env
: "${ALLOWED_ORIGINS:?set ALLOWED_ORIGINS in .env}"
: > origins.caddy
for origin in $ALLOWED_ORIGINS; do
  case "$origin" in
    https://*|http://localhost:*|http://127.0.0.1:*) printf 'not header Origin %s\n' "${origin%/}" >> origins.caddy ;;
    *) echo "not an origin: $origin (expected https://host or http://localhost:port)" >&2; exit 1 ;;
  esac
done
