# Aile — ortak yaşam uygulaması

Ailenin ortak kullandığı, telefona mağaza olmadan kurulan web uygulaması (PWA).
Üç modül: **Yapılacaklar**, **Alışveriş**, **Para** (kartlar, faturalar, alacak/verecek, ev bütçesi).

- iPhone: Safari → Paylaş → **Ana Ekrana Ekle**
- Android: Chrome → menü → **Uygulamayı yükle**

Mağaza, Apple Developer hesabı, imzalama, APK yok. Güncelleme otomatik düşer.

**Yayın:** https://yukselerol.github.io/aile/ (GitHub Pages, `gh-pages` dalı)

## Durum

| Parça | Durum |
|---|---|
| Arayüz + 3 modül | ✅ çalışıyor |
| Yerel mod (cihazda saklama) | ✅ çalışıyor |
| Bulut senkron (Supabase) | ⏳ Supabase projesi açılınca `.env` ile devreye girer |
| Telefon kurulumu | ✅ yayında — adresi açıp Ana Ekrana Ekle |

## Klasörler

```
app/                  uygulama (Vite + React + TypeScript)
  src/                arayüz, sayfalar, veri katmanı
  public/             ikonlar (logo'dan üretilir)
  supabase/schema.sql Supabase şeması (tek seferlik kurulum)
  scripts/logo.mjs    logo → ikon üretimi (192/512/maskable/180/32)
docs/KURULUM.md       kurulum ve yayına alma adımları
docs/logo-kaynak.png  logo kaynağı (kare portre)
```

## Logo / ikon

Ikonlar `docs/logo-kaynak.png` dosyasından üretilir; kaynak değişince:

```bash
cd app && npm run icons
```


## Geliştirme

```bash
cd app
npm install
npm run dev        # http://localhost:5199
npm run build      # dist/ üretir
```

Supabase anahtarları yoksa uygulama **yerel modda** açılır: veriler yalnız o cihazda
(`localStorage`) durur, senkron yoktur. Anahtarlar `.env` dosyasına yazılınca
bulut moduna geçer (bkz. `docs/KURULUM.md`).

## Bilinen sınırlar (v1)

- **Aynı kaydı iki kişi aynı anda düzenlerse** son yazan kazanır (alan bazlı birleştirme yok). Aile kullanımında pratikte nadir.
- **Bildirim yok:** iOS'ta PWA bildirimleri kısıtlı; kritik tarihler uygulama içindeki "Yaklaşan ödemeler" ile takip edilir.
- **Fatura ödemesi** iki cihazdan aynı saniyede işaretlenirse iki gider kaydı oluşabilir; tek cihazdan işaretlemek yeterli.
- Sunucu tarafı otomatik yedek yok; Ayarlar → **Verileri dışa aktar** ile JSON alınır.

## Teknik özet

- **Senkron:** Supabase (Postgres + Auth + Realtime), ev bazlı RLS. Her üye kendi
  hesabıyla girer, aynı "ev"e bağlanır; kim ne ekledi/ödedi görünür.
- **Çevrimdışı:** yazma işlemleri kuyruğa alınır, bağlantı gelince eşitlenir.
- **Para:** kart limiti/borç/ekstre, fatura (tekrarlayan), alacak-verecek, aylık
  kategori planı, gelir-gider hareketleri.
- **Veri:** aile bütçesi dışında kişisel veri toplanmaz; analitik yok.

Üreten: OpenCode (Anka) · 28.11.2026
