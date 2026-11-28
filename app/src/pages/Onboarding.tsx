import { useState } from 'react'
import { Home, Users, Loader2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { Field } from '../components/ui'

export default function Onboarding() {
  const me = useStore((s) => s.data.me)
  const createHousehold = useStore((s) => s.createHousehold)
  const joinHousehold = useStore((s) => s.joinHousehold)
  const signOut = useStore((s) => s.signOut)

  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [homeName, setHomeName] = useState('Evimiz')
  const [myName, setMyName] = useState(me?.name ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'create') {
        if (!homeName.trim()) throw new Error('Ev adı gerekli.')
        await createHousehold(homeName.trim(), myName.trim() || me?.name)
      } else {
        if (code.trim().length < 4) throw new Error('Ev kodu en az 4 karakter.')
        await joinHousehold(code.trim().toUpperCase())
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem tamamlanamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full px-6 py-10" style={{ background: 'var(--bg)' }}>
      <div className="w-full max-w-[420px] mx-auto">
        <h1 className="text-[26px] font-bold tracking-tight">Hoş geldin{myName ? `, ${myName.split(' ')[0]}` : ''}</h1>
        <p className="mt-1 mb-6 text-[14.5px]" style={{ color: 'var(--muted)' }}>
          Son adım: evini kur veya ailenin kurduğu eve katıl.
        </p>

        <div className="seg mb-5">
          <button type="button" data-on={mode === 'create'} onClick={() => setMode('create')} style={{ flex: 1 }}>
            <Home size={15} className="inline mr-1.5 -mt-0.5" />
            Yeni ev
          </button>
          <button type="button" data-on={mode === 'join'} onClick={() => setMode('join')} style={{ flex: 1 }}>
            <Users size={15} className="inline mr-1.5 -mt-0.5" />
            Eve katıl
          </button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <Field label="Adın">
            <input className="input" value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Ailede görünecek ad" />
          </Field>

          {mode === 'create' ? (
            <Field label="Ev adı" hint="Örn. “Yüksel Ailesi”. Sonradan değiştirilebilir.">
              <input className="input" value={homeName} onChange={(e) => setHomeName(e.target.value)} placeholder="Evimiz" />
            </Field>
          ) : (
            <Field label="Ev kodu" hint="Ev sahibi Ayarlar ekranındaki 8 haneli kodu paylaşır.">
              <input
                className="input uppercase tracking-[0.2em] font-semibold"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={8}
                autoCapitalize="characters"
              />
            </Field>
          )}

          {error && (
            <div className="text-[13px] font-medium rounded-xl px-3 py-2" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
              {error}
            </div>
          )}

          <button className="btn btn-primary btn-block mt-2" disabled={busy} type="submit">
            {busy ? <Loader2 size={17} className="animate-spin" /> : null}
            {mode === 'create' ? 'Evi oluştur' : 'Eve katıl'}
          </button>
        </form>

        <button className="btn btn-ghost btn-block mt-4" onClick={() => void signOut()} type="button">
          Farklı hesapla giriş yap
        </button>
      </div>
    </div>
  )
}
