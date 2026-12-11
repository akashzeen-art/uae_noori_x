#!/usr/bin/env bash
set -euo pipefail
# First-time HTTPS for NoorieX (HTTP must already work on port 80)
# Set DOMAIN / WWW_DOMAIN before running.

APP_DIR="${APP_DIR:-/var/www/vaszeen/Uae_Noorie_X}"
DOMAIN="${DOMAIN:-nooriex.example}"
WWW_DOMAIN="${WWW_DOMAIN:-www.${DOMAIN}}"

if ! command -v certbot >/dev/null 2>&1; then
  apt update
  apt install -y certbot python3-certbot-nginx
fi

certbot --nginx --redirect -d "$DOMAIN" -d "$WWW_DOMAIN"

echo "SSL configured. Test: https://${DOMAIN}/"
