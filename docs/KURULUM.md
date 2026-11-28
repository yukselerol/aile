# Aile — kurulum

## 0. Ne olacak?

İki adım var:

1. **Supabase projesi** (ücretsiz) → telefonlar arasında anlık senkron.
2. **Yayına alma** → telefona kurulacak adres.

Supabase anahtarı girilmezse uygulama yine açılır ama **yerel modda** çalışır
(veri sadece o telefonda). Aile senkronu için 1. adım şart.

---

## 1. Supabase projesi (≈5 dakika)

1. https://supabase.com/dashboard → **New project**
   - İsim: `aile`
   - Veritabanı şifresi: kaydet (uygulama kullanmaz, panel için)
   - Region: **Central EU (Frankfurt)** — Türkiye'ye en yakın
   - Plan: **Free**
2. Proje açılınca soldan **SQL Editor** → **New query**.
3. `app/supabase/schema.sql` dosyasının **tamamını** yapıştır → **Run**.
   - "Success. No rows returned" görürsen tamam.
4. **Authentication → Sign In / Providers → User Signups**:
   - **Allow new users to sign up: OFF** → uygulamaya yalnız senin açtığın hesaplar girer
   - **Confirm email: OFF**
   - **Save**
   - **Authentication → Users → Add user** ile hesapları sen açarsın (e-posta + geçici şifre, "Auto Confirm User" işaretli). Kişi ilk girişten sonra **Ayarlar → Şifre değiştir** ile kendi şifresini belirler.
5. **Project Settings → API**:
   - `Project URL` ve `anon public` anahtarını kopyala.

> Ücretsiz plan: 500 MB veritabanı, 50.000 aylık kullanıcı. Aile listeleri için
> ömür boyu yeter. Proje **7 gün hiç kullanılmazsa** durur; panelden tek tıkla
> geri açılır, veri kaybolmaz. Günlük kullanımda bu hiç olmaz.

## 2. Anahtarları yaz

`app/.env` dosyası oluştur:

```bash
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Sonra:

```bash
cd app
npm run build
```

## 3. Yayına al (GitHub Pages)

Depo adı `aile` ise adres `https://<kullanıcı>.github.io/aile/` olur; build
alt dizin için yapılmalı:

```bash
cd app
VITE_BASE=/aile/ npm run build
cd dist && git init -b gh-pages && git add -A \
  && git commit -m "yayın" \
  && git push -f <depo-adresi> gh-pages
```

GitHub → **Settings → Pages** → Source: **Deploy from a branch** → `gh-pages` / `/ (root)`.

> Özel alan adı gerekmez. İstenirse sonradan bağlanır.

## 4. Telefonlara kur

**iPhone:** adresi **Safari**'de aç → Paylaş → **Ana Ekrana Ekle**.
**Android:** adresi **Chrome**'da aç → ⋮ → **Uygulamayı yükle**.

Kurulumdan sonra uygulama tam ekran açılır, internet olmadan da listeler görünür.

## 5. Aile

1. İlk kişi (sen): **Giriş yap** → **Yeni ev** (ev adı) → ev yöneticisi olursun.
2. **Ayarlar** → **Ev kodu**nu paylaş (örn. `K7M2PQX9`).
3. Diğerleri: hesabı sen açarsın (Authentication → Users → Add user) → uygulamada **Giriş yap** → **Eve katıl** → kodu yazar.
4. Hepsi aynı listeyi, aynı bütçeyi görür; değişiklik anında düşer.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Uygulama "yerel mod" diyor | `app/.env` yok veya build'den sonra oluşturulmuş → `.env` ekle, tekrar build |
| Giriş yapamıyorum, e-posta onayı istiyor | Authentication → Email → Confirm email **OFF** |
| Ev kodu geçersiz | Kod büyük harf, 8 karakter (0/O, 1/I yok); Ayarlar ekranındaki kodun aynısı |
| "Proje duraklatıldı" | Supabase panelinden **Restore** (veri kaybı yok) |
| Telefonda eski sürüm | Uygulamayı kapat-aç; gerekirse tarayıcıda sayfayı yenile |

## Güvenlik modeli

| Katman | Ne yapar |
|---|---|
| Supabase Auth (e-posta + şifre) | Giriş kapısı; kayıt kapalı, hesapları yönetici açar |
| RLS politikaları | Her satır `household_id` ile korunur; başka evin verisi okunamaz/yazılamaz |
| Özel işler (`is_private`) | Yalnız oluşturan görür; sunucuda da filtrelenir |
| Ev yöneticisi rolü | Kodu yenileme ve üye çıkarma yalnız yöneticide |
| Davet kodu | 8 hane, 10 dakikada 8 deneme sınırı |
| Cihaz PIN'i | Telefonu eline alan uygulamayı açamaz (SHA-256, cihazda) |

> Uygulama kodu herkese açık olabilir; güvenlik koddaki bir şifreye değil, bu katmanlara dayanır.

## Notlar

- Parola/anahtar içeren `.env` dosyası paylaşılmaz, depoya konmaz.
- `anon` anahtarı tarayıcıda görünür; yetkiyi **RLS** kısıtlar (ev dışı veri okunamaz).
- Yedek: Ayarlar → **Verileri dışa aktar** (JSON).
