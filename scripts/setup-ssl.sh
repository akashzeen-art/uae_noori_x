#!/usr/bin/env bash
set -euo pipefail
# First-time HTTPS for ahentv.com (HTTP must already work on port 80)

APP_DIR="${APP_DIR:-/var/www/vaszeen/Ghana_AhenTV}"

if ! command -v certbot >/dev/null 2>&1; then
  apt update
  apt install -y certbot python3-certbot-nginx
fi

certbot --nginx --redirect -d ahentv.com -d www.ahentv.com

echo "SSL configured. Test: https://ahentv.com/"
