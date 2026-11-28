# Aile İşleri — Telegram botu

Alışveriş listesini Telegram'dan yönetir; fiş/fatura fotoğrafı ve sesli mesaj kabul eder.
Uygulama ile **aynı** Supabase evine bağlıdır: botun eklediği ürün telefonda anında görünür.

## Ne yapar

| Girdi | Sonuç |
|---|---|
| Düz yazı | Alışveriş listesine ekler. Virgül/satırla ayır: `süt, ekmek, 2 kg domates` |
| `Oyuncak: lego` ya da `[Kitap] suç ve ceza` | Kategoriyi sen belirlersin |
| `/liste` | Numaralı liste (kategoriye göre) |
| `/al 2 5` | Alınanları listeden düşer |
| `/sil 3` | Alınmadı, listeden siler |
| `/ozet` | Bu ayın gelir / gider / kalan |
| Fotoğraf veya PDF | Fişi kaydeder, tutarı sorar → gider olarak işler |
| Sesli mesaj | Yazıya çevirip listeye ekler (whisper kuruluysa) |

Yazıdan kategori tahmini de yapılır: "lego" → Oyuncak, "kıyma" → Kasap, "bebek bezi" → Bebek.

## Güvenlik

- Bot, Supabase'de **ayrı bir kullanıcıdır** (`bot@aile.local`), ev üyesi olarak bağlıdır.
  Servis anahtarı (service_role) kullanılmaz; RLS kuralları bot için de geçerlidir.
- Yalnız eşleşme kodunu bilen sohbetler kullanabilir: `/start AILE-XXXX`.
- Bot token'ı ve şifresi Pi'de `/srv/anka-apps/aile-bot/.env` (600) dosyasındadır.

## Kurulum

```bash
# 1) Telegram'da @BotFather → /newbot → ad: Aile İşleri → token
# 2) Mac'ten:
cd bot
TOKEN='123456:ABC...' PAIR_CODE='AILE-7K2M' BOT_PASSWORD='...' ./install.sh
```

`install.sh` dosyaları Pi'ye kopyalar, `.env` yazar, `anka-app-aile-bot.service` servisini kurar.

## Bakım

```bash
ssh -i ~/.ssh/id_raspberry piadmin@100.82.21.13 \
  'journalctl -u anka-app-aile-bot -n 50 --no-pager'
sudo systemctl restart anka-app-aile-bot   # Pi'de
```

Fişler: `/srv/anka-apps/aile-bot/receipts/YYYY-MM/`.

## Sesli mesaj (isteğe bağlı)

Pi'de whisper.cpp yoksa bot sesli mesaja "yazı olarak gönder" der. Kurmak için:

```bash
# Pi'de
sudo apt install -y ffmpeg cmake build-essential
git clone https://github.com/ggerganov/whisper.cpp /srv/anka-apps/aile-bot/whisper.cpp
cd /srv/anka-apps/aile-bot/whisper.cpp && cmake -B build && cmake --build build -j4
mkdir -p ../models && curl -L -o ../models/ggml-base.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin
# .env'ye: WHISPER_BIN=/srv/anka-apps/aile-bot/whisper.cpp/build/bin/whisper-cli
sudo systemctl restart anka-app-aile-bot
```
