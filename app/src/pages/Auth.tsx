import { useState } from 'react'
import { Loader2, Mail, Lock, User } from 'lucide-react'
import { useStore } from '../lib/store'
import { Field } from '../components/ui'

export default function AuthPage() {
  const signIn = useStore((s) => s.signIn)
  const signUp = useStore((s) => s.signUp)
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (!email.trim() || password.length < 6) {
      setError('E-posta ve en az 6 karakterli şifre gerekli.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'in') {
        await signIn(email, password)
      } else {
        if (!name.trim()) {
          setError('Adını yaz.')
          setBusy(false)
          return
        }
        const res = await signUp(name, email, password)
        if (res.needsConfirm) {
          setInfo('Hesap oluşturuldu. E-postana gelen onay bağlantısına dokun, sonra giriş yap.')
          setMode('in')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bir şeyler ters gitti.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full flex flex-col justify-center px-6 py-10" style={{ background: 'var(--bg)' }}>
      <div className="w-full max-w-[420px] mx-auto">
        <div className="mb-8">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Aile"
            width={64}
            height={64}
            className="w-16 h-16 rounded-2xl object-cover mb-5"
            style={{ boxShadow: 'var(--shadow)' }}
          />
          <h1 className="text-[30px] font-bold tracking-tight leading-tight">Aile</h1>
          <p className="mt-1 text-[15px]" style={{ color: 'var(--muted)' }}>
            Yapılacaklar, market ve ev bütçesi — hepsi tek yerde, ailece ortak.
          </p>
        </div>

        <div className="seg mb-5">
          <button type="button" data-on={mode === 'in'} onClick={() => setMode('in')} style={{ flex: 1 }}>
            Giriş yap
          </button>
          <button type="button" data-on={mode === 'up'} onClick={() => setMode('up')} style={{ flex: 1 }}>
            Hesap oluştur
          </button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === 'up' && (
            <Field label="Adın">
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input className="input pl-9" value={name} onChange={(e) => setName(e.target.value)} placeholder="Yüksel" autoComplete="name" />
              </div>
            </Field>
          )}
          <Field label="E-posta">
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input
                className="input pl-9"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
              />
            </div>
          </Field>
          <Field label="Şifre">
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
              <input
                className="input pl-9"
                type="password"
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
              />
            </div>
          </Field>

          {error && (
            <div className="text-[13px] font-medium rounded-xl px-3 py-2" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
              {error}
            </div>
          )}
          {info && (
            <div className="text-[13px] font-medium rounded-xl px-3 py-2" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>
              {info}
            </div>
          )}

          <button className="btn btn-primary btn-block mt-1" disabled={busy} type="submit">
            {busy ? <Loader2 size={17} className="animate-spin" /> : null}
            {mode === 'in' ? 'Giriş yap' : 'Hesabı oluştur'}
          </button>
        </form>

        <p className="text-[12px] leading-relaxed mt-6 text-center" style={{ color: 'var(--muted)' }}>
          Aileye özel uygulama. Veriler yalnızca ev grubunuzdaki üyeler tarafından görülür.
        </p>
      </div>
    </div>
  )
}
