import { useState } from 'react'
import { Loader2, Mail, Lock } from 'lucide-react'
import { useStore } from '../lib/store'
import { Field } from '../components/ui'

export default function AuthPage() {
  const signIn = useStore((s) => s.signIn)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('E-posta ve şifre gerekli.')
      return
    }
    setBusy(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.')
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

        <form onSubmit={submit} className="flex flex-col gap-3">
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </Field>

          {error && (
            <div className="text-[13px] font-medium rounded-xl px-3 py-2" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
              {error}
            </div>
          )}

          <button className="btn btn-primary btn-block mt-1" disabled={busy} type="submit">
            {busy ? <Loader2 size={17} className="animate-spin" /> : null}
            Giriş yap
          </button>
        </form>

        <div className="mt-6 rounded-xl px-3.5 py-3 text-[12.5px] leading-relaxed" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
          Uygulamaya yalnız ev yöneticisinin açtığı hesaplar girebilir. Hesabın yoksa yöneticiden davet isteyin.
        </div>

        <p className="text-[12px] leading-relaxed mt-4 text-center" style={{ color: 'var(--muted)' }}>
          Veriler yalnızca ev grubunuzdaki üyeler tarafından görülür.
        </p>
      </div>
    </div>
  )
}
