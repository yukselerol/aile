#!/usr/bin/env bash
# Aile uygulamasını GitHub Pages'e (gh-pages dalı) yayınlar.
#
#   ./deploy.sh git@github.com:yukselerol/aile.git /aile/
#
# 1. argüman: depo adresi   2. argüman: alt dizin (depo adıyla aynı olmalı)
set -euo pipefail

REMOTE="${1:-}"
BASE="${2:-/}"
if [ -z "$REMOTE" ]; then
  echo "kullanım: ./deploy.sh <git-remote-url> [base-path, örn /aile/]" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT/app"

echo "→ build (base=$BASE)"
VITE_BASE="$BASE" npm run build

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R dist/. "$TMP"/
touch "$TMP/.nojekyll"

cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="aile-deploy" -c user.email="deploy@local" commit -q -m "yayın $(date +%Y-%m-%d\ %H:%M)"
git push -q -f "$REMOTE" gh-pages

echo "✓ gh-pages güncellendi: $BASE"
echo "  GitHub → Settings → Pages → Branch: gh-pages / (root)"
