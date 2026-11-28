import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, Download, LogOut, Moon, Sun, Smartphone, Wifi, WifiOff, RefreshCw, Check, Lock, ShieldCheck, X, RotateCw, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { CLOUD, backend } from '../lib/db'
import { Avatar, Field, Sheet, applyTheme, confirmAction, getTheme, useBackGuard, type ThemeMode } from '../components/ui'
import { initials } from '../lib/format'
import { clearPin, hasPin, setPin, checkPin } from '../lib/lock'

export default function Settings({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data)
  const renameMe = useStore((s) => s.renameMe)
  const signOut = useStore((s) => s.signOut)
  const pending = useStore((s) => s.pending)
  const rotateCode = useStore((s) => s.rotateCode)
  const changePassword = useStore((s) => s.changePassword)
  const createMember = useStore((s) => s.createMember)
  const removeMember = useStore((s) => s.removeMember)
  const online = useStore((s) => s.online)
  const sync = useStore((s) => s.sync)
  const toast = useStore((s) => s.toast)

  const close = useBackGuard(onClose)
  const [name, setName] = useState(data.me?.name ?? '')
  const [theme, setTheme] = useState<ThemeMode>(getTheme())
  const [copied, setCopied] = useState(false)
  const [pinOn, setPinOn] = useState(hasPin())
  const [pwSheet, setPwSheet] = useState(false)
  const [memberSheet, setMemberSheet] = useState(false)
  const [pinSheet, setPinSheet] = useState<'set' | 'off' | null>(null)
  const isAdmin = data.me?.role === 'admin'

  useEffect(() => {
    setTheme(getTheme())
  }, [])

  const code = data.household?.invite_code ?? '—'
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator

  async function shareCode() {
    const text = `Aile uygulamasına katıl — ev kodu: ${code}`
    if (canShare) {
      try {
        await navigator.share({ title: 'Aile', text })
        return
      } catch {
        /* iptal */
      }
    }
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  async function exportJson() {
    const all = await backend.exportAll()
    const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `aile-yedek-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Yedek indirildi')
  }

  return (
    <div className="min-h-full" style={{ background: 'var(--bg)' }}>
      <div className="container safe-top">
        <header className="page-head">
          <div className="flex items-center gap-2">
            <button className="icon-btn" onClick={close} aria-label="Geri" type="button">
              <ArrowLeft size={18} />
            </button>
            <h1 className="page-title text-[22px]">Ayarlar</h1>
          </div>
        </header>

        <div className="card card-pad flex items-center gap-3">
          <Avatar member={data.me} size={46} />
          <div className="flex-1 min-w-0">
            <input
              className="input font-semibold"
              style={{ padding: '9px 11px', fontSize: 15 }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                if (name.trim() && name.trim() !== data.me?.name) void renameMe(name.trim())
              }}
              placeholder="Adın"
            />
            {isAdmin ? <span className="badge badge-brand mt-1">Ev yöneticisi</span> : null}
            {data.me?.email ? (
              <div className="text-[12px] mt-1 truncate" style={{ color: 'var(--muted)' }}>
                {data.me.email}
              </div>
            ) : null}
          </div>
        </div>

        <section className="section">
          <div className="section-head">
            <span className="section-title">Ev</span>
          </div>
          <div className="card card-pad">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[15px] font-semibold">{data.household?.name ?? '—'}</div>
                <div className="text-[12px]" style={{ color: 'var(--muted)' }}>
                  {data.members.length} üye
                </div>
              </div>
              <div className="flex gap-2">
                {isAdmin && (
                  <button
                    className="btn btn-sm"
                    type="button"
                    aria-label="Kodu yenile"
                    onClick={async () => {
                      if (await confirmAction('Ev kodu yenilensin mi? Eski kodla katılmak isteyenler bağlanamaz.', { ok: 'Yenile', danger: false })) {
                        await rotateCode()
                      }
                    }}
                  >
                    <RotateCw size={14} />
                  </button>
                )}
                <button className="btn btn-sm" onClick={() => void shareCode()} type="button">
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Kopyalandı' : 'Kodu paylaş'}
                </button>
              </div>
            </div>
            <div
              className="mt-3 rounded-xl px-3 py-2.5 flex items-center justify-between"
              style={{ background: 'var(--surface-2)' }}
            >
              <span className="text-[12px]" style={{ color: 'var(--muted)' }}>
                Ev kodu
              </span>
              <span className="num font-bold tracking-[0.25em] text-[16px]">{code}</span>
            </div>
            <p className="text-[12px] leading-relaxed mt-2" style={{ color: 'var(--muted)' }}>
              Aile üyesi bu kodla “Eve katıl” diyerek aynı listeye bağlanır. Kodu yalnız aile içinde paylaş.
            </p>
          </div>

          <div className="section-head mt-4 px-2">
            <span className="section-title">Üyeler</span>
            {isAdmin ? (
              <button className="text-[12.5px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--brand)' }} onClick={() => setMemberSheet(true)} type="button">
                <Plus size={14} /> Üye ekle
              </button>
            ) : null}
          </div>
          <div className="card">
            {data.members.map((m) => (
              <div key={m.id} className="row">
                <Avatar member={m} size={30} />
                <span className="text-[14px] font-medium flex-1">{m.name}</span>
                {m.role === 'admin' && m.id !== data.me?.id ? <span className="badge">yönetici</span> : null}
                {m.id === data.me?.id && <span className="badge badge-brand">sen</span>}
                {isAdmin && m.id !== data.me?.id ? (
                  <button
                    className="tap text-[var(--muted)]"
                    aria-label="Üyeyi çıkar"
                    type="button"
                    onClick={async () => {
                      if (await confirmAction(`${m.name} evden çıkarılsın mı? Listelere erişimi kesilir.`, { ok: 'Çıkar', danger: true })) {
                        await removeMember(m.id)
                      }
                    }}
                  >
                    <X size={16} />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <span className="section-title">Senkron</span>
          </div>
          <div className="card">
            <div className="row">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--surface-2)' }}>
                {online ? <Wifi size={15} /> : <WifiOff size={15} />}
              </div>
              <div className="row-main">
                <div className="row-title text-[14px]">{CLOUD ? 'Bulut (Supabase)' : 'Yerel mod'}</div>
                <div className="row-sub">
                  {CLOUD ? (online ? 'Bağlı · anlık senkron' : 'Çevrimdışı · değişiklikler bekliyor') : 'Sadece bu cihazda saklanıyor'}
                  {pending > 0 ? ` · ${pending} bekleyen` : ''}
                </div>
              </div>
              <button className="icon-btn" onClick={() => void sync()} aria-label="Yenile" type="button" style={{ width: 34, height: 34 }}>
                <RefreshCw size={15} />
              </button>
            </div>
            {CLOUD ? (
              <div className="row">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)' }}>
                  <Lock size={15} />
                </div>
                <button className="row-main text-left" onClick={() => setPwSheet(true)} type="button">
                  <div className="row-title text-[14px]">Şifre değiştir</div>
                  <div className="row-sub">Hesabının giriş şifresi</div>
                </button>
              </div>
            ) : null}
            <div className="row">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--surface-2)' }}>
                <Download size={15} />
              </div>
              <button className="row-main text-left" onClick={() => void exportJson()} type="button">
                <div className="row-title text-[14px]">Verileri dışa aktar</div>
                <div className="row-sub">JSON yedeği indir</div>
              </button>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <span className="section-title">Güvenlik</span>
          </div>
          <div className="card">
            <div className="row">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)' }}>
                <ShieldCheck size={15} />
              </div>
              <div className="row-main">
                <div className="row-title text-[14px]">Uygulama kilidi</div>
                <div className="row-sub">{pinOn ? 'Açık · açılışta PIN sorulur' : 'Kapalı · telefonu eline alan uygulamayı açar'}</div>
              </div>
              <button className={pinOn ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-primary'} onClick={() => setPinSheet(pinOn ? 'off' : 'set')} type="button">
                <Lock size={14} /> {pinOn ? 'Kaldır' : 'PIN belirle'}
              </button>
            </div>
          </div>
          <p className="text-[12px] leading-relaxed mt-2 px-1" style={{ color: 'var(--muted)' }}>
            PIN cihazda saklanır (SHA-256). Hesap şifresi yerine geçmez; sunucuya gönderilmez. 2 dakikadan uzun süre arka planda kalırsa yeniden sorulur.
          </p>
        </section>

        <section className="section">
          <div className="section-head">
            <span className="section-title">Görünüm</span>
          </div>
          <div className="card card-pad">
            <div className="seg">
              {(
                [
                  { v: 'system', l: 'Sistem' },
                  { v: 'light', l: 'Açık' },
                  { v: 'dark', l: 'Koyu' }
                ] as { v: ThemeMode; l: string }[]
              ).map((o) => (
                <button
                  key={o.v}
                  type="button"
                  data-on={theme === o.v}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setTheme(o.v)
                    applyTheme(o.v)
                  }}
                >
                  {o.v === 'dark' ? <Moon size={14} className="inline mr-1 -mt-0.5" /> : o.v === 'light' ? <Sun size={14} className="inline mr-1 -mt-0.5" /> : null}
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <span className="section-title">Telefona kurulum</span>
          </div>
          <div className="card card-pad">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)' }}>
                <Smartphone size={15} />
              </div>
              <div className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                <b style={{ color: 'var(--text)' }}>iPhone:</b> Safari’de aç → Paylaş → “Ana Ekrana Ekle”.
                <br />
                <b style={{ color: 'var(--text)' }}>Android:</b> Chrome’da aç → menü → “Uygulamayı yükle”.
              </div>
            </div>
          </div>
        </section>

        <p className="text-[12px] leading-relaxed mt-4 px-1" style={{ color: 'var(--muted)' }}>
          Her üye kendi hesabıyla girer, aynı eve bağlanır. Kim ne ekledi/ödedi görünür.
        </p>

        {CLOUD && (
          <button
            className="btn btn-danger btn-block mt-5"
            onClick={async () => {
              await signOut()
              onClose()
            }}
            type="button"
          >
            <LogOut size={16} /> Çıkış yap
          </button>
        )}

        {memberSheet && (
          <MemberSheet
            onClose={() => setMemberSheet(false)}
            onSubmit={async (m) => {
              await createMember(m)
            }}
          />
        )}

        {pwSheet && <PasswordSheet onClose={() => setPwSheet(false)} onSubmit={changePassword} />}

        {pinSheet === 'set' && (
          <PinSheet
            onClose={() => setPinSheet(null)}
            onDone={() => {
              setPinOn(true)
              setPinSheet(null)
              toast('Uygulama kilidi açıldı')
            }}
          />
        )}
        {pinSheet === 'off' && (
          <PinOffSheet
            onClose={() => setPinSheet(null)}
            onDone={() => {
              setPinOn(false)
              setPinSheet(null)
              toast('Uygulama kilidi kaldırıldı')
            }}
          />
        )}

        <div className="text-center text-[11.5px] py-6" style={{ color: 'var(--muted)' }}>
          Aile İşleri · v1.0 · {CLOUD ? 'bulut senkron' : 'yerel mod'}
          <br />
          {data.me ? initials(data.me.name) : ''}
        </div>
      </div>
    </div>
  )
}


/* ---------------- PIN ---------------- */

function PinSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = a.length >= 4 && a.length <= 6 && a === b

  return (
    <Sheet title="PIN belirle" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="PIN (4-6 hane)" hint="Sadece rakam. Unutursan oturumu kapatıp yeniden giriş yapabilirsin.">
          <input
            className="input num tracking-[0.3em] text-center text-[20px]"
            inputMode="numeric"
            type="password"
            maxLength={6}
            value={a}
            onChange={(e) => setA(e.target.value.replace(/\D/g, ''))}
            autoFocus
          />
        </Field>
        <Field label="Tekrar">
          <input
            className="input num tracking-[0.3em] text-center text-[20px]"
            inputMode="numeric"
            type="password"
            maxLength={6}
            value={b}
            onChange={(e) => setB(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
      </div>
      <button
        className="btn btn-primary btn-block mt-5"
        disabled={!valid || busy}
        type="button"
        onClick={async () => {
          setBusy(true)
          await setPin(a)
          setBusy(false)
          onDone()
        }}
      >
        Kilidi aç
      </button>
    </Sheet>
  )
}

function PinOffSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  return (
    <Sheet title="Kilidi kaldır" onClose={onClose}>
      <Field label="Mevcut PIN">
        <input
          className="input num tracking-[0.3em] text-center text-[20px]"
          inputMode="numeric"
          type="password"
          maxLength={6}
          value={pin}
          autoFocus
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      {err ? (
        <div className="text-[13px] mt-2" style={{ color: 'var(--red)' }}>
          PIN hatalı.
        </div>
      ) : null}
      <button
        className="btn btn-danger btn-block mt-5"
        type="button"
        disabled={pin.length < 4}
        onClick={async () => {
          if (await checkPin(pin)) {
            clearPin()
            onDone()
          } else {
            setErr(true)
          }
        }}
      >
        Kilidi kaldır
      </button>
    </Sheet>
  )
}


function PasswordSheet({ onClose, onSubmit }: { onClose: () => void; onSubmit: (p: string) => Promise<void> }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const ok = a.length >= 6 && a === b

  return (
    <Sheet title="Şifre değiştir" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Yeni şifre" hint="En az 6 karakter.">
          <input className="input" type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} autoFocus />
        </Field>
        <Field label="Yeni şifre (tekrar)">
          <input className="input" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
        </Field>
        {err ? <div className="text-[13px]" style={{ color: 'var(--red)' }}>{err}</div> : null}
      </div>
      <button
        className="btn btn-primary btn-block mt-5"
        disabled={!ok || busy}
        type="button"
        onClick={async () => {
          setBusy(true)
          setErr(null)
          try {
            await onSubmit(a)
            onClose()
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Şifre değiştirilemedi')
          } finally {
            setBusy(false)
          }
        }}
      >
        Kaydet
      </button>
    </Sheet>
  )
}


function MemberSheet({
  onClose,
  onSubmit
}: {
  onClose: () => void
  onSubmit: (m: { name: string; username: string; password: string }) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const ok = name.trim().length > 0 && /^[a-z0-9._-]{3,20}$/.test(username.trim().toLowerCase()) && password.length >= 6

  function suggest() {
    const harf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    setPassword(Array.from({ length: 8 }, () => harf[Math.floor(Math.random() * harf.length)]).join(''))
  }

  if (done) {
    return (
      <Sheet title="Üye eklendi" onClose={onClose}>
        <div className="rounded-xl px-3.5 py-3 text-[13px] leading-relaxed" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>
          <b>{name}</b> artık giriş yapabilir.
        </div>
        <div className="mt-3 rounded-xl px-3 py-2.5" style={{ background: 'var(--surface-2)' }}>
          <div className="text-[12px]" style={{ color: 'var(--muted)' }}>
            Kullanıcı adı
          </div>
          <div className="font-semibold text-[15px]">{username.toLowerCase()}</div>
          <div className="text-[12px] mt-2" style={{ color: 'var(--muted)' }}>
            Geçici şifre
          </div>
          <div className="font-semibold text-[15px] num">{password}</div>
        </div>
        <p className="text-[12px] leading-relaxed mt-3" style={{ color: 'var(--muted)' }}>
          Bu bilgileri kişiye ilet. İlk girişten sonra Ayarlar → Şifre değiştir ile kendi şifresini belirlesin. Uygulamada “Eve katıl”a gerek yok, hesap doğrudan bu eve bağlandı.
        </p>
        <button className="btn btn-primary btn-block mt-4" onClick={onClose} type="button">
          Tamam
        </button>
      </Sheet>
    )
  }

  return (
    <Sheet title="Üye ekle" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ad">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Ayşe" autoFocus />
        </Field>
        <Field label="Kullanıcı adı" hint="3-20 karakter; küçük harf, rakam, . _ -">
          <input
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="ayse"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
        <Field label="Geçici şifre" hint="En az 6 karakter. Kişi ilk girişte değiştirebilir.">
          <div className="flex gap-2">
            <input className="input flex-1" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            <button className="btn btn-sm" type="button" onClick={suggest}>
              Öner
            </button>
          </div>
        </Field>
        {err ? (
          <div className="text-[13px] font-medium rounded-xl px-3 py-2" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
            {err}
          </div>
        ) : null}
      </div>
      <button
        className="btn btn-primary btn-block mt-5"
        disabled={!ok || busy}
        type="button"
        onClick={async () => {
          setBusy(true)
          setErr(null)
          try {
            await onSubmit({ name: name.trim(), username: username.trim().toLowerCase(), password })
            setDone(true)
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Üye eklenemedi')
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Ekleniyor…' : 'Üyeyi oluştur'}
      </button>
    </Sheet>
  )
}
