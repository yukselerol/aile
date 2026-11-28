#!/usr/bin/env python3
"""
Aile İşleri — Telegram botu.

Alışveriş listesine yazı/ses ile ürün ekler, listeyi gösterir, alınanı düşer.
Fiş/fatura fotoğrafı veya PDF gelirse saklar, tutarı sorup gider olarak işler.

Bağımlılık yok: yalnız Python standart kütüphanesi + Telegram/Supabase REST.
"""
from __future__ import annotations

import html
import json
import os
import threading
import uuid
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parent
STATE_FILE = BASE / "state.json"
SCHED_FILE = BASE / "sched.json"
RECEIPT_DIR = BASE / "receipts"

TOKEN = os.environ.get("TELEGRAM_TOKEN", "").strip()
SB_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SB_KEY = os.environ.get("SUPABASE_KEY", "").strip()
BOT_EMAIL = os.environ.get("BOT_EMAIL", "").strip()
BOT_PASSWORD = os.environ.get("BOT_PASSWORD", "").strip()
PAIR_CODE = os.environ.get("PAIR_CODE", "").strip().upper()
WHISPER_BIN = os.environ.get("WHISPER_BIN", "").strip()  # ör. /srv/anka-apps/aile-bot/whisper.cpp/main

CATEGORIES = [
    "Manav", "Kasap", "Süt & Kahvaltılık", "Bakkal", "Donmuş", "İçecek", "Temizlik",
    "Kişisel Bakım", "Oyuncak", "Kitap", "Kıyafet", "Elektronik", "Ev & Dekor",
    "Bebek", "Evcil Hayvan", "Hediye", "Diğer",
]

KEYWORDS: list[tuple[tuple[str, ...], str]] = [
    (("oyuncak", "lego", "puzzle", "yapboz", "peluş", "pelus"), "Oyuncak"),
    (("kitap", "defter", "kalem", "boya", "roman", "ansiklopedi"), "Kitap"),
    (("tişört", "tisort", "pantolon", "ayakkabı", "ayakkabi", "çorap", "corap", "mont", "elbise", "gömlek", "gomlek"), "Kıyafet"),
    (("şampuan", "sampuan", "diş macunu", "dis macunu", "sabun", "deodorant", "krem", "tıraş", "tiras"), "Kişisel Bakım"),
    (("bebek bezi", "bebek maması", "biberon", "emzik", "ıslak mendil", "islak mendil"), "Bebek"),
    (("kedi", "köpek", "kopek", "kuş yemi", "kus yemi", "akvaryum", "kum"), "Evcil Hayvan"),
    (("deterjan", "çamaşır", "camasir", "bulaşık", "bulasik", "temizlik", "süpürge", "supurge", "çöp poşeti", "cop poseti"), "Temizlik"),
    (("süt", "sut", "ekmek", "yumurta", "peynir", "yoğurt", "yogurt", "tereyağı", "tereyagi", "kahvaltı"), "Süt & Kahvaltılık"),
    (("domates", "salatalık", "salatalik", "elma", "muz", "portakal", "meyve", "sebze", "patates", "soğan", "sogan", "biber"), "Manav"),
    (("kıyma", "kiyma", "tavuk", "biftek", "kuzu", "sucuk", "salam"), "Kasap"),
    (("kola", "meyve suyu", "çay", "cay", "kahve", "içecek", "icecek", "su "), "İçecek"),
    (("şarj", "sarj", "kablo", "pil", "ampul", "elektronik", "kulaklık", "kulaklik"), "Elektronik"),
    (("çiçek", "cicek", "hediye", "kart"), "Hediye"),
    (("perde", "halı", "hali", "yastık", "yastik", "tabak", "bardak", "tencere"), "Ev & Dekor"),
]

MAX_ITEMS = 25


# ------------------------------------------------------------------ yardımcı
def tl(n: float) -> str:
    return f"{n:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def log(*a: object) -> None:
    print(datetime.now().strftime("%H:%M:%S"), *a, flush=True)


def http(method: str, url: str, headers: dict | None = None, body: bytes | None = None, timeout: int = 60) -> tuple[int, bytes]:
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def http_json(method: str, url: str, headers: dict | None = None, payload: object | None = None, timeout: int = 60) -> tuple[int, object]:
    body = None
    h = {"Content-Type": "application/json", **(headers or {})}
    if payload is not None:
        body = json.dumps(payload).encode()
    status, raw = http(method, url, h, body, timeout)
    try:
        return status, json.loads(raw.decode() or "null")
    except Exception:
        return status, raw.decode(errors="replace")[:400]


def load_sched() -> dict:
    try:
        return json.loads(SCHED_FILE.read_text())
    except Exception:
        return {}


def save_sched(d: dict) -> None:
    tmp = SCHED_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1))
    tmp.replace(SCHED_FILE)


def load_state() -> dict:
    try:
        return json.loads(STATE_FILE.read_text())
    except Exception:
        return {"chats": {}, "pending": {}}


def save_state(st: dict) -> None:
    tmp = STATE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(st, ensure_ascii=False, indent=1))
    tmp.replace(STATE_FILE)


# ------------------------------------------------------------------ telegram
def tg(method: str, payload: dict | None = None, timeout: int = 70) -> object:
    url = f"https://api.telegram.org/bot{TOKEN}/{method}"
    status, data = http_json("POST", url, payload=payload or {}, timeout=timeout)
    if status != 200:
        log("TG hata", method, status, str(data)[:200])
        return None
    return data.get("result") if isinstance(data, dict) else None


def reply(chat_id: int, text: str, extra: dict | None = None) -> None:
    payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": True}
    if extra:
        payload.update(extra)
    tg("sendMessage", payload)


def send_document(chat_id: int, filename: str, data: bytes, caption: str = "") -> None:
    boundary = "----aile" + uuid.uuid4().hex
    parts: list[bytes] = []
    for k, v in (("chat_id", str(chat_id)), ("caption", caption)):
        parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
    parts.append(
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"document\"; filename=\"{filename}\"\r\n"
        f"Content-Type: application/json\r\n\r\n".encode()
        + data
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode())
    body = b"".join(parts)
    http(
        "POST",
        f"https://api.telegram.org/bot{TOKEN}/sendDocument",
        {"Content-Type": f"multipart/form-data; boundary={boundary}"},
        body,
        timeout=90,
    )


def tg_file(file_id: str, dest: Path) -> bool:
    info = tg("getFile", {"file_id": file_id})
    if not info:
        return False
    path = info.get("file_path")
    if not path:
        return False
    url = f"https://api.telegram.org/file/bot{TOKEN}/{path}"
    status, raw = http("GET", url, timeout=90)
    if status != 200:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(raw)
    return True


# ------------------------------------------------------------------ supabase
class SB:
    def __init__(self) -> None:
        self.token = ""
        self.exp = 0.0
        self.household = ""
        self.profile = ""

    def headers(self, prefer: str | None = None) -> dict:
        h = {"apikey": SB_KEY, "Authorization": f"Bearer {self.token}"}
        if prefer:
            h["Prefer"] = prefer
        return h

    def login(self) -> None:
        status, data = http_json(
            "POST",
            f"{SB_URL}/auth/v1/token?grant_type=password",
            {"apikey": SB_KEY},
            {"email": BOT_EMAIL, "password": BOT_PASSWORD},
        )
        if status != 200 or not isinstance(data, dict) or "access_token" not in data:
            raise RuntimeError(f"Supabase giriş başarısız: {status} {str(data)[:200]}")
        self.token = data["access_token"]
        self.exp = time.time() + int(data.get("expires_in", 3600)) - 90
        me = self.get("profiles", {"select": "*"}) or []
        if not me:
            raise RuntimeError("Bot kullanıcısının profili yok")
        self.profile = me[0]["id"]
        self.household = me[0].get("household_id") or ""
        if not self.household:
            raise RuntimeError("Bot kullanıcısı bir eve bağlı değil")
        log("Supabase giriş tamam, ev:", self.household)

    def ensure(self) -> None:
        if time.time() > self.exp or not self.token:
            self.login()

    def get(self, table: str, params: dict) -> list:
        self.ensure()
        q = urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
        status, data = http_json("GET", f"{SB_URL}/rest/v1/{table}?{q}", self.headers())
        if status not in (200, 206):
            log("SB GET hata", table, status, str(data)[:200])
            return []
        return data if isinstance(data, list) else []

    def insert(self, table: str, row: dict) -> bool:
        self.ensure()
        row.setdefault("household_id", self.household)
        status, data = http_json("POST", f"{SB_URL}/rest/v1/{table}", self.headers("return=minimal"), row)
        if status not in (200, 201, 204):
            log("SB POST hata", table, status, str(data)[:200])
            return False
        return True

    def delete(self, table: str, rid: str) -> bool:
        self.ensure()
        status, _ = http_json("DELETE", f"{SB_URL}/rest/v1/{table}?id=eq.{urllib.parse.quote(rid)}", self.headers("return=minimal"))
        return status in (200, 204)

    def items(self) -> list[dict]:
        return self.get("items", {"select": "id,name,qty,category,created_at", "order": "created_at.asc"})

    def category_id(self, name: str) -> str | None:
        rows = self.get("categories", {"select": "id,name", "name": f"eq.{name}"})
        return rows[0]["id"] if rows else None


SB_CLIENT = SB()


# ------------------------------------------------------------------ mantık
def guess_category(name: str) -> str:
    low = " " + name.lower() + " "
    for words, cat in KEYWORDS:
        if any(w in low for w in words):
            return cat
    return "Diğer"


def split_qty(text: str) -> tuple[str, str | None]:
    units = r"(lt|kg|gr|adet|paket|kutu|şişe|sise|demet|pkt)"
    # sonda: "domates 2 kg"
    m = re.search(rf"\s+(\d+([.,]\d+)?)\s*{units}\b\.?$", text, re.I)
    if m:
        return text[: m.start()].strip(), m.group(0).strip()
    # başta: "2 kg domates"
    m = re.match(rf"^(\d+([.,]\d+)?)\s*{units}\b\s+(.+)$", text, re.I)
    if m:
        return m.group(4).strip(), f"{m.group(1)} {m.group(3).lower()}"
    return text.strip(), None


def parse_items(text: str) -> list[tuple[str, str, str | None]]:
    out: list[tuple[str, str, str | None]] = []
    parts: list[str] = []
    for line in text.splitlines():
        for piece in re.split(r"[,;]", line):
            piece = piece.strip(" .-–")
            if piece:
                parts.append(piece)
    for p in parts[:MAX_ITEMS]:
        cat = ""
        m = re.match(r"^(?:\[(.{2,24})\]|(.{2,24}):)\s*(.+)$", p)
        if m:
            cat = (m.group(1) or m.group(2)).strip()
            p = m.group(3).strip()
        name, qty = split_qty(p)
        if not name:
            continue
        if cat and cat.lower() in [c.lower() for c in CATEGORIES]:
            cat = next(c for c in CATEGORIES if c.lower() == cat.lower())
        elif cat:
            cat = cat[:1].upper() + cat[1:]
        else:
            cat = guess_category(name)
        out.append((name, cat, qty))
    return out


def add_items(chat_id: int, text: str) -> None:
    parsed = parse_items(text)
    if not parsed:
        reply(chat_id, "Ekleyecek bir şey bulamadım. Örnek:\n<code>süt, ekmek, 2 kg domates</code>")
        return
    added, failed = [], []
    for name, cat, qty in parsed:
        ok = SB_CLIENT.insert("items", {"name": name[:120], "category": cat, "qty": qty, "checked": False})
        (added if ok else failed).append(f"{name}" + (f" ({qty})" if qty else ""))
    lines = []
    if added:
        lines.append("🛒 <b>Listeye eklendi</b>\n" + "\n".join("• " + html.escape(a) for a in added))
    if failed:
        lines.append("⚠️ Eklenemedi: " + html.escape(", ".join(failed)))
    reply(chat_id, "\n\n".join(lines))


def show_list(chat_id: int, st: dict) -> None:
    items = SB_CLIENT.items()
    if not items:
        reply(chat_id, "Liste boş. Yazdığın her şey alışveriş listesine eklenir.")
        return
    groups: dict[str, list[dict]] = {}
    for it in items:
        groups.setdefault(it.get("category") or "Diğer", []).append(it)
    order = [c for c in CATEGORIES if c in groups] + [c for c in groups if c not in CATEGORIES]
    lines, ids = [], []
    for cat in order:
        lines.append(f"\n<b>{html.escape(cat)}</b>")
        for it in groups[cat]:
            ids.append(it["id"])
            qty = f" · {html.escape(str(it['qty']))}" if it.get("qty") else ""
            lines.append(f"{len(ids)}. {html.escape(str(it['name']))}{qty}")
    st["chats"].setdefault(str(chat_id), {})["items"] = ids
    save_state(st)
    reply(chat_id, "🛒 <b>Alışveriş listesi</b>\n" + "\n".join(lines) + "\n\nAlınanı düş: <code>/al 1 3</code>")


def remove_items(chat_id: int, args: list[str], st: dict, bought: bool) -> None:
    ids = st["chats"].get(str(chat_id), {}).get("items", [])
    if not ids:
        reply(chat_id, "Önce <code>/liste</code> yaz, numaraları göreyim.")
        return
    picked: list[str] = []
    for a in args:
        if a.isdigit():
            n = int(a)
            if 1 <= n <= len(ids):
                picked.append(ids[n - 1])
    if not picked:
        reply(chat_id, "Geçerli numara yok. Örnek: <code>/al 2 5</code>")
        return
    ok = sum(1 for rid in picked if SB_CLIENT.delete("items", rid))
    reply(chat_id, f"{'✅ Alındı olarak işaretlendi' if bought else '🗑 Silindi'}: {ok} ürün")


def month_summary(chat_id: int) -> None:
    today = date.today()
    start = today.replace(day=1).isoformat()
    rows = SB_CLIENT.get("transactions", {"select": "type,amount,date", "date": f"gte.{start}"})
    income = sum(float(r["amount"]) for r in rows if r.get("type") == "income")
    expense = sum(float(r["amount"]) for r in rows if r.get("type") == "expense")
    cats = SB_CLIENT.get("categories", {"select": "plan,kind"})
    plan = sum(float(c.get("plan") or 0) for c in cats if c.get("kind") == "expense")
    kalan = plan - expense
    reply(
        chat_id,
        "📊 <b>Bu ay</b>\n"
        f"Gelir: <b>{tl(income)} ₺</b>\n"
        f"Gider: <b>{tl(expense)} ₺</b>\n"
        f"Plan: {tl(plan)} ₺ · Kalan: <b>{tl(kalan)} ₺</b>",
    )


def handle_receipt(chat_id: int, msg: dict, st: dict) -> None:
    doc = msg.get("document") or {}
    photos = msg.get("photo") or []
    file_id = doc.get("file_id") or (photos[-1]["file_id"] if photos else None)
    if not file_id:
        return
    name = doc.get("file_name") or f"fis-{int(time.time())}.jpg"
    safe = re.sub(r"[^\w.\-]", "_", name)[-60:]
    folder = RECEIPT_DIR / date.today().strftime("%Y-%m")
    dest = folder / f"{datetime.now().strftime('%H%M%S')}-{safe}"
    if not tg_file(file_id, dest):
        reply(chat_id, "Dosyayı alamadım, tekrar gönderir misin?")
        return
    st.setdefault("pending", {})[str(chat_id)] = {"file": str(dest), "at": time.time()}
    save_state(st)
    reply(chat_id, "🧾 Fiş kaydedildi.\nTutarı yaz (örn. <code>450,50</code>), gider olarak işleyeyim. İstemezsen <code>/iptal</code>.")


def handle_amount(chat_id: int, text: str, st: dict) -> bool:
    pend = st.get("pending", {}).get(str(chat_id))
    if not pend:
        return False
    raw = text.replace(".", "").replace(",", ".") if text.count(",") == 1 else text
    try:
        amount = float(re.sub(r"[^\d.]", "", raw))
    except Exception:
        return False
    if amount <= 0:
        return False
    cat_id = SB_CLIENT.category_id("Fatura")
    ok = SB_CLIENT.insert(
        "transactions",
        {
            "type": "expense",
            "amount": round(amount, 2),
            "category_id": cat_id,
            "date": date.today().isoformat(),
            "note": Path(pend["file"]).name[:80],
        },
    )
    st["pending"].pop(str(chat_id), None)
    save_state(st)
    reply(chat_id, f"✅ {tl(amount)} ₺ gider olarak işlendi." if ok else "Kaydedemedim, tekrar dene.")
    return True


def transcribe(path: Path) -> str | None:
    if not WHISPER_BIN:
        return None
    wav = path.with_name(path.stem + "-16k.wav")
    if os.system(f'ffmpeg -y -loglevel error -i "{path}" -ar 16000 -ac 1 "{wav}"') != 0:
        return None
    out = path.with_suffix("")
    rc = os.system(f'"{WHISPER_BIN}" -m "{BASE}/models/ggml-base.bin" -f "{wav}" -l tr -nt -otxt -of "{out}"')
    if rc != 0:
        return None
    txt = Path(str(out) + ".txt")
    return txt.read_text(errors="replace").strip() if txt.exists() else None


HELP = (
    "<b>Aile İşleri botu</b>\n\n"
    "• Düz yazı → alışveriş listesine ekler (virgül/satırla ayır)\n"
    "• <code>Oyuncak: lego</code> → kategori belirterek ekler\n"
    "• <code>/liste</code> → listeyi numaralı gösterir\n"
    "• <code>/al 2 5</code> → alınanları listeden düşer\n"
    "• <code>/sil 3</code> → listeden siler (alınmadı)\n"
    "• <code>/ozet</code> → bu ayın gelir/gider/kalan\n"
    "• Fotoğraf/PDF → fiş kaydedilir, tutarı sorar\n"
    "• Sesli mesaj → yazıya çevirip ekler"
)


# ------------------------------------------------------------------ hatırlatma + yedek
TABLES_FOR_BACKUP = ["todos", "items", "shop_categories", "accounts", "categories", "transactions", "bills", "debts"]


def all_chats(st: dict) -> list[int]:
    return [int(c) for c in st.get("chats", {}).keys()]


def check_reminders(sched: dict) -> None:
    """Önümüzdeki 2 gün içinde ödenecek fatura/kart varsa bir kez hatırlat."""
    bugun = date.today()
    hatirlatilan = sched.setdefault("reminded", {})
    st = load_state()
    mesajlar: list[str] = []

    for b in SB_CLIENT.get("bills", {"select": "id,name,amount,due_date,paid"}):
        if b.get("paid"):
            continue
        try:
            gun = (date.fromisoformat(b["due_date"]) - bugun).days
        except Exception:
            continue
        if 0 <= gun <= 2:
            key = f"bill:{b['id']}:{b['due_date']}"
            if key in hatirlatilan:
                continue
            hatirlatilan[key] = True
            ne = "bugün" if gun == 0 else f"{gun} gün sonra"
            mesajlar.append(f"🧾 <b>{html.escape(b['name'])}</b> {ne} ödeniyor · {tl(float(b['amount']))} ₺")

    # kart son ödeme günü
    bugun_gun = bugun.day
    for a in SB_CLIENT.get("accounts", {"select": "id,name,due_day,statement_amount,debt,kind"}):
        if a.get("kind") != "credit" or not a.get("due_day"):
            continue
        kalan = (int(a["due_day"]) - bugun_gun) % 31
        if kalan > 2:
            continue
        key = f"card:{a['id']}:{bugun.isoformat()}"
        if key in hatirlatilan:
            continue
        hatirlatilan[key] = True
        tutar = float(a.get("statement_amount") or a.get("debt") or 0)
        mesajlar.append(f"💳 <b>{html.escape(a['name'])}</b> son ödeme {kalan} gün içinde · {tl(tutar)} ₺" if tutar else f"💳 <b>{html.escape(a['name'])}</b> son ödeme {kalan} gün içinde")

    # temizlik: 60 günden eski hatırlatma kayıtları
    if len(hatirlatilan) > 500:
        for k in list(hatirlatilan)[: len(hatirlatilan) - 500]:
            hatirlatilan.pop(k, None)

    if mesajlar:
        metin = "⏰ <b>Yaklaşan ödemeler</b>\n" + "\n".join(mesajlar)
        for c in all_chats(st):
            reply(c, metin)


def weekly_backup(sched: dict) -> None:
    """Pazar günleri 10:00'dan sonra haftada bir JSON yedeği gönderir."""
    now = datetime.now()
    if now.weekday() != 6 or now.hour < 10:
        return
    hafta = now.strftime("%G-W%V")
    if sched.get("backup_week") == hafta:
        return
    data: dict = {"tarih": now.isoformat(timespec="seconds"), "ev": SB_CLIENT.household, "tablolar": {}}
    for t in TABLES_FOR_BACKUP:
        data["tablolar"][t] = SB_CLIENT.get(t, {"select": "*"})
    raw = json.dumps(data, ensure_ascii=False, indent=1).encode()
    for c in all_chats(load_state()):
        send_document(c, f"aile-yedek-{now.strftime('%Y-%m-%d')}.json", raw, "Haftalık yedek")
    sched["backup_week"] = hafta


def scheduler() -> None:
    while True:
        time.sleep(1800)
        try:
            sched = load_sched()
            check_reminders(sched)
            weekly_backup(sched)
            save_sched(sched)
        except Exception as e:
            log("zamanlayıcı hatası", type(e).__name__, str(e)[:160])


# ------------------------------------------------------------------ döngü
def allowed(chat_id: int, st: dict) -> bool:
    return str(chat_id) in st.get("chats", {})


def handle_update(upd: dict, st: dict) -> None:
    msg = upd.get("message") or upd.get("edited_message")
    if not msg:
        return
    chat_id = msg["chat"]["id"]
    text = (msg.get("text") or "").strip()

    if text.startswith("/start"):
        parts = text.split()
        kod = parts[1].upper() if len(parts) > 1 else ""
        if allowed(chat_id, st):
            reply(chat_id, "Zaten bağlısın.\n\n" + HELP)
            return
        if PAIR_CODE and kod == PAIR_CODE:
            st.setdefault("chats", {})[str(chat_id)] = {"at": time.time()}
            save_state(st)
            reply(chat_id, "✅ Bağlandı. " + HELP)
        else:
            reply(chat_id, "Bu bot aileye özeldir.\nBağlanmak için: <code>/start EŞLEŞME-KODU</code>")
        return

    if not allowed(chat_id, st):
        reply(chat_id, "Önce <code>/start EŞLEŞME-KODU</code> ile bağlan.")
        return

    if text in ("/yardim", "/help", "yardım", "yardim"):
        reply(chat_id, HELP)
        return
    if text.startswith("/liste") or text.lower() in ("liste", "list"):
        show_list(chat_id, st)
        return
    if text.startswith("/al"):
        remove_items(chat_id, text.split()[1:], st, bought=True)
        return
    if text.startswith("/sil"):
        remove_items(chat_id, text.split()[1:], st, bought=False)
        return
    if text.startswith("/ozet"):
        month_summary(chat_id)
        return
    if text.startswith("/iptal"):
        st.get("pending", {}).pop(str(chat_id), None)
        save_state(st)
        reply(chat_id, "İptal edildi.")
        return

    if msg.get("voice") or msg.get("audio"):
        audio = msg.get("voice") or msg.get("audio")
        dest = BASE / "tmp" / f"voice-{int(time.time())}.ogg"
        if not tg_file(audio["file_id"], dest):
            reply(chat_id, "Sesi alamadım.")
            return
        metin = transcribe(dest)
        if not metin:
            reply(chat_id, "Sesi şu an yazıya çeviremiyorum. Yazı olarak gönderir misin?")
            return
        reply(chat_id, f"🎧 “{html.escape(metin)}”")
        add_items(chat_id, metin)
        return

    if msg.get("document") or msg.get("photo"):
        handle_receipt(chat_id, msg, st)
        return

    if text:
        if handle_amount(chat_id, text, st):
            return
        add_items(chat_id, text)


def main() -> None:
    missing = [k for k, v in {
        "TELEGRAM_TOKEN": TOKEN, "SUPABASE_URL": SB_URL, "SUPABASE_KEY": SB_KEY,
        "BOT_EMAIL": BOT_EMAIL, "BOT_PASSWORD": BOT_PASSWORD,
    }.items() if not v]
    if missing:
        print("Eksik ayar:", ", ".join(missing), file=sys.stderr)
        sys.exit(2)

    SB_CLIENT.login()
    st = load_state()
    threading.Thread(target=scheduler, daemon=True).start()
    offset = int(st.get("offset", 0))
    log("Bot başladı")
    while True:
        try:
            updates = tg("getUpdates", {"offset": offset, "timeout": 50, "allowed_updates": ["message"]}, timeout=70)
            if not updates:
                continue
            for upd in updates:
                offset = max(offset, upd.get("update_id", 0) + 1)
                try:
                    handle_update(upd, st)
                except Exception as e:  # tek mesaj botu düşürmesin
                    log("işleme hatası", type(e).__name__, str(e)[:200])
                    st.setdefault("chats", {})
                st["offset"] = offset
                save_state(st)
        except KeyboardInterrupt:
            break
        except Exception as e:
            log("döngü hatası", type(e).__name__, str(e)[:200])
            time.sleep(3)


if __name__ == "__main__":
    main()
