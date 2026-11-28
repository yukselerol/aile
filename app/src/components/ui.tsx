import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, X } from 'lucide-react'
import type { Member } from '../lib/types'
import { initials } from '../lib/format'
import { useStore } from '../lib/store'

/* ---------------- Sheet ---------------- */

export function Sheet({
  title,
  onClose,
  children,
  footer
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const close = useBackGuard(onClose)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return createPortal(
    <div className="overlay" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grab" />
        <div className="flex items-start justify-between gap-3">
          <h2 className="sheet-title">{title}</h2>
          <button className="icon-btn -mt-1" onClick={close} aria-label="Kapat" type="button">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer ? <div className="mt-5">{footer}</div> : null}
      </div>
    </div>,
    document.body
  )
}

let guardSeq = 0

/**
 * Telefonun geri tuşu / kenardan kaydırma hareketini "kapat" yapar.
 * Dönen fonksiyon, kapatma düğmeleri için kullanılır.
 */
export function useBackGuard(onBack: () => void) {
  const ref = useRef(onBack)
  ref.current = onBack
  const token = useRef(0)

  useEffect(() => {
    const id = ++guardSeq
    token.current = id
    history.pushState({ ...(history.state || {}), guard: id }, '')
    const onPop = () => ref.current()
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      // Kapanışta kendi geçmiş kaydımızı tüket (StrictMode'un çift mount'unda tetiklenmez:
      // yeni mount farklı bir guard id'si yazar).
      queueMicrotask(() => {
        if (history.state?.guard === id) history.back()
      })
    }
  }, [])

  return useCallback(() => {
    if (history.state?.guard === token.current) history.back()
    else ref.current()
  }, [])
}

/* ---------------- Onay ---------------- */

type ConfirmReq = { msg: string; ok?: string; danger?: boolean; resolve: (v: boolean) => void }
let confirmSet: ((r: ConfirmReq | null) => void) | null = null

export function confirmAction(msg: string, opts?: { ok?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    confirmSet?.({ msg, ok: opts?.ok, danger: opts?.danger, resolve })
  })
}

export function ConfirmHost() {
  const [req, setReq] = useState<ConfirmReq | null>(null)
  useEffect(() => {
    confirmSet = setReq
    return () => {
      confirmSet = null
    }
  }, [])
  if (!req) return null
  const close = (v: boolean) => {
    req.resolve(v)
    setReq(null)
  }
  return (
    <div className="overlay" onClick={() => close(false)}>
      <div className="sheet pop" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" />
        <p className="text-[15px] font-semibold leading-snug mb-5">{req.msg}</p>
        <div className="flex gap-2">
          <button className="btn btn-soft flex-1" onClick={() => close(false)} type="button">
            Vazgeç
          </button>
          <button className={`btn flex-1 ${req.danger === false ? 'btn-primary' : 'btn-danger'}`} onClick={() => close(true)} type="button">
            {req.ok ?? 'Sil'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Küçük parçalar ---------------- */

export function Avatar({ member, size = 34 }: { member?: Member | null; size?: number }) {
  if (!member) return null
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: member.color || '#0f766e', fontSize: size * 0.38 }}
      title={member.name}
    >
      {initials(member.name)}
    </span>
  )
}

export function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="empty">
      <div className="empty-ico">{icon}</div>
      <div className="font-semibold text-[15px]" style={{ color: 'var(--text)' }}>
        {title}
      </div>
      {text ? <div className="mt-1 leading-relaxed">{text}</div> : null}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} data-on={value === o.value} onClick={() => onChange(o.value)} type="button">
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function CheckBox({ on, round }: { on: boolean; round?: boolean }) {
  return (
    <span className={`check ${round ? 'check-round' : ''}`} data-on={on} aria-hidden>
      <Check size={15} strokeWidth={3} />
    </span>
  )
}

export function Toast() {
  const msg = useStore((s) => s.toastMsg)
  const action = useStore((s) => s.toastAction)
  if (!msg) return null
  return createPortal(
    <div className="toast flex items-center gap-3">
      <span>{msg}</span>
      {action ? (
        <button
          type="button"
          className="font-bold underline underline-offset-2 shrink-0"
          style={{ color: 'var(--bg)' }}
          onClick={() => {
            action.run()
            useStore.setState({ toastMsg: null, toastAction: null })
          }}
        >
          {action.label}
        </button>
      ) : null}
    </div>,
    document.body
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="text-[12px] leading-snug" style={{ color: 'var(--muted)' }}>{hint}</span> : null}
    </label>
  )
}

/* ---------------- Hata sınırı ---------------- */

export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state: { err: Error | null } = { err: null }

  static getDerivedStateFromError(err: Error) {
    return { err }
  }

  render() {
    if (this.state.err) {
      return (
        <div className="min-h-full flex flex-col items-center justify-center px-8 text-center" style={{ background: 'var(--bg)' }}>
          <div className="text-[18px] font-bold">Bir şeyler ters gitti</div>
          <p className="text-[13px] mt-1 mb-4" style={{ color: 'var(--muted)' }}>
            Verilerin cihazında güvende. Sayfayı yenilemek çoğu zaman yeter.
          </p>
          <button className="btn btn-primary" onClick={() => location.reload()} type="button">
            Yenile
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

/* ---------------- Tema ---------------- */

export type ThemeMode = 'system' | 'light' | 'dark'
const THEME_KEY = 'aile.theme'

export function getTheme(): ThemeMode {
  const v = localStorage.getItem(THEME_KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export function applyTheme(mode: ThemeMode) {
  localStorage.setItem(THEME_KEY, mode)
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]:not([media])')
  if (meta) meta.setAttribute('content', dark ? '#0e1116' : '#faf9f7')
}

export function useThemeListener() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const fn = () => {
      if (getTheme() === 'system') applyTheme('system')
    }
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
}

/* ---------------- Autofocus ---------------- */

export function useAutoFocus<T extends HTMLElement>(active = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!active) return
    const t = setTimeout(() => ref.current?.focus(), 120)
    return () => clearTimeout(t)
  }, [active])
  return ref
}
