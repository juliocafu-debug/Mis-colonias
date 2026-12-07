#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run build
if command -v wrangler >/dev/null; then
  wrangler_cmd=(wrangler)
else
  wrangler_cmd=(npx --yes wrangler@4)
fi
config=wrangler.example.jsonc
"${wrangler_cmd[@]}" d1 migrations apply DB --local --config "$config"
mkdir -p .wrangler
CACHE_DIR="$PWD/.wrangler" "${PYTHON:-python3}" -m flask --app server run --host 127.0.0.1 --port 8787 &
flask_pid=$!
trap 'kill "$flask_pid" 2>/dev/null || true' EXIT
export CLOUDFLARE_INCLUDE_PROCESS_ENV=false
"${wrangler_cmd[@]}" dev --local --ip 127.0.0.1 --port 8788 --config "$config" \
  --var AUTH_ORIGIN=http://localhost:8788 --var SEARCH_ORIGIN=http://127.0.0.1:8787 --var LOCAL_LOGIN=true
