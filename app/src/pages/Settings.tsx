import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, Download, LogOut, Moon, Sun, Smartphone, Wifi, WifiOff, RefreshCw, Check } from 'lucide-react'
import { useStore } from '../lib/store'
import { CLOUD, backend } from '../lib/db'
import { Avatar, applyTheme, getTheme, useBackGuard, type ThemeMode } from '../components/ui'
import { initials } from '../lib/format'

export default function Settings({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data)
  const renameMe = useStore((s) => s.renameMe)
  const signOut = useStore((s) => s.signOut)
  const pending = useStore((s) => s.pending)
  const online = useStore((s) => s.online)
  const sync = useStore((s) => s.sync)
  const toast = useStore((s) => s.toast)

  const close = useBackGuard(onClose)
  const [name, setName] = useState(data.me?.name ?? '')
  const [theme, setTheme] = useState<ThemeMode>(getTheme())
  const [copied, setCopied] = useState(false)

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
              <button className="btn btn-sm" onClick={() => void shareCode()} type="button">
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Kopyalandı' : 'Kodu paylaş'}
              </button>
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
          </div>
          <div className="card">
            {data.members.map((m) => (
              <div key={m.id} className="row">
                <Avatar member={m} size={30} />
                <span className="text-[14px] font-medium flex-1">{m.name}</span>
                {m.id === data.me?.id && <span className="badge badge-brand">sen</span>}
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

        <div className="text-center text-[11.5px] py-6" style={{ color: 'var(--muted)' }}>
          Aile · v1.0 · {CLOUD ? 'bulut senkron' : 'yerel mod'}
          <br />
          {data.me ? initials(data.me.name) : ''}
        </div>
      </div>
    </div>
  )
}
