#!/usr/bin/env bash
set -euo pipefail
# Run on server after FileZilla upload:
#   cd /var/www/vaszeen/Ghana_AhenTV
#   bash scripts/start-on-server.sh

APP_DIR="${APP_DIR:-/var/www/vaszeen/Ghana_AhenTV}"
PORT=5506
PM2_NAME="ghana-ahentv"

cd "$APP_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required on the server."
  exit 1
fi

if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
  PORT=$PORT pm2 restart "$PM2_NAME" --update-env
else
  PORT=$PORT pm2 start server.mjs --name "$PM2_NAME"
fi

pm2 save
echo "AhenTV running on port $PORT (PM2: $PM2_NAME)"
curl -fsS "http://127.0.0.1:${PORT}/" | head -c 120
echo ""
