import { useState } from 'react'
import { Lock, Delete } from 'lucide-react'
import { checkPin, pinLength } from '../lib/lock'

export default function LockScreen({ onUnlock, onForgot }: { onUnlock: () => void; onForgot: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const len = pinLength() || 4

  async function submit(value: string) {
    setBusy(true)
    const ok = await checkPin(value)
    setBusy(false)
    if (ok) {
      onUnlock()
    } else {
      setError(true)
      setPin('')
      setTimeout(() => setError(false), 900)
    }
  }

  function tap(d: string) {
    if (busy) return
    const next = (pin + d).slice(0, 6)
    setPin(next)
    if (next.length === len) void submit(next)
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-8" style={{ background: 'var(--bg)' }}>
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
        style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
      >
        <Lock size={24} />
      </div>
      <div className="text-[19px] font-bold">Aile kilitli</div>
      <div className="text-[13px] mt-1 mb-7" style={{ color: 'var(--muted)' }}>
        Devam etmek için PIN'ini gir
      </div>

      <div className="flex gap-3 mb-8">
        {Array.from({ length: len }, (_, i) => i).map((i) => (
          <span
            key={i}
            className="rounded-full transition-all"
            style={{
              width: 14,
              height: 14,
              background: i < pin.length ? 'var(--brand)' : 'transparent',
              border: `1.5px solid ${error ? 'var(--red)' : i < pin.length ? 'var(--brand)' : 'var(--line)'}`
            }}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 w-full max-w-[260px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} className="btn" style={{ height: 58, fontSize: 21, fontWeight: 600 }} onClick={() => tap(d)} type="button">
            {d}
          </button>
        ))}
        <span />
        <button className="btn" style={{ height: 58, fontSize: 21, fontWeight: 600 }} onClick={() => tap('0')} type="button">
          0
        </button>
        <button className="btn btn-ghost" style={{ height: 58 }} onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Sil" type="button">
          <Delete size={20} />
        </button>
      </div>

      {pin.length > len ? (
        <button className="btn btn-primary btn-block mt-4" onClick={() => void submit(pin)} type="button">
          Aç
        </button>
      ) : null}

      <button className="btn btn-ghost mt-6 text-[13px]" onClick={onForgot} type="button">
        PIN'i unuttum
      </button>
    </div>
  )
}
