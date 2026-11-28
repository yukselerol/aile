#!/usr/bin/env bash
# Botun kodunu Pi'ye gönderir ve servisi yeniden başlatır.
#   ./deploy.sh
set -euo pipefail
KEY="$HOME/.ssh/id_raspberry"
HOST="100.82.21.13"
SUSER="piadmin"
DIR="/srv/anka-apps/aile-bot"
SSH_OPTS=(-o BatchMode=yes -o StrictHostKeyChecking=accept-new -i "$KEY")

cd "$(dirname "$0")"

rsync -az -e "ssh ${SSH_OPTS[*]}" \
  --exclude '.env' --exclude '__pycache__' --exclude 'state.json' \
  --exclude 'receipts' --exclude 'tmp' --exclude 'models' \
  ./ "$SUSER@$HOST:$DIR/"

ssh "${SSH_OPTS[@]}" "$SUSER@$HOST" \
  "sudo systemctl restart anka-app-aile-bot && sleep 2 && systemctl is-active anka-app-aile-bot && journalctl -u anka-app-aile-bot -n 3 --no-pager | tail -2"
