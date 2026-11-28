# Aile İşleri botu — Pi'ye kurulum
#
#   TOKEN=123:ABC PAIR_CODE=AILE-7K2M BOT_PASSWORD='...' ./install.sh
#
# Bot token'ı @BotFather'dan alınır (/newbot → ad: Aile İşleri).
set -euo pipefail

: "${TOKEN:?TELEGRAM_TOKEN gerekli (@BotFather)}"
PAIR_CODE="${PAIR_CODE:-}"
: "${BOT_PASSWORD:?BOT_PASSWORD gerekli (Supabase bot kullanıcısı)}"

if [ -z "$PAIR_CODE" ]; then
  PAIR_CODE="AILE-$(LC_ALL=C tr -dc 'A-Z2-9' </dev/urandom | head -c 4)"
fi

KEY="$HOME/.ssh/id_raspberry"
HOST="100.82.21.13"
SUSER="piadmin"
DIR="/srv/anka-apps/aile-bot"
SSH="ssh -i $KEY -o BatchMode=yes -o StrictHostKeyChecking=accept-new"
SB_URL="https://vqrwyfjsypxoejscqfbz.supabase.co"
SB_KEY="sb_publishable_4ImuV9hbEfqwYolWqDnc_w_mHhAj-ke"

echo "→ dizin hazırlanıyor"
$SSH "$SUSER@$HOST" "mkdir -p $DIR/receipts $DIR/tmp"

echo "→ dosyalar kopyalanıyor"
rsync -az --delete -e "ssh -i $KEY -o BatchMode=yes -o StrictHostKeyChecking=accept-new" \
  --exclude '.env' --exclude '__pycache__' --exclude 'state.json' --exclude 'receipts' --exclude 'tmp' \
  "$(dirname "$0")"/ "$SUSER@$HOST:$DIR/"

echo "→ ayarlar yazılıyor (600)"
$SSH "$SUSER@$HOST" "umask 077 && cat > $DIR/.env <<'EOF'
TELEGRAM_TOKEN=$TOKEN
PAIR_CODE=$PAIR_CODE
SUPABASE_URL=$SB_URL
SUPABASE_KEY=$SB_KEY
BOT_EMAIL=bot@aile.local
BOT_PASSWORD=$BOT_PASSWORD
EOF
chmod 600 $DIR/.env"

echo "→ servis kuruluyor"
$SSH "$SUSER@$HOST" "sudo cp $DIR/aile-bot.service /etc/systemd/system/anka-app-aile-bot.service && sudo systemctl daemon-reload && sudo systemctl enable anka-app-aile-bot >/dev/null && sudo systemctl reset-failed anka-app-aile-bot 2>/dev/null; sudo systemctl restart anka-app-aile-bot"
sleep 2
$SSH "$SUSER@$HOST" "systemctl is-active anka-app-aile-bot; journalctl -u anka-app-aile-bot -n 8 --no-pager | tail -8"

echo
echo "✓ Hazır. Telegram'da bota şunu yaz:  /start $PAIR_CODE"
