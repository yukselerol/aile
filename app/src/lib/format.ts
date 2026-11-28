const nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function money(n: number | null | undefined, opts?: { sign?: boolean; decimals?: boolean }): string {
  const raw = Number(n ?? 0)
  const v = Number.isFinite(raw) ? raw : 0
  const hasKurus = Math.abs(v % 1) > 0.004
  const body = opts?.decimals || hasKurus ? nf2.format(v) : nf0.format(v)
  const sign = opts?.sign && v > 0 ? '+' : ''
  return `${sign}${body} ₺`
}

export function numeral(n: number): string {
  return nf0.format(n)
}

/** "1.250,75", "1250.75", "1 250" gibi girdileri sayıya çevirir. Çözülemezse NaN. */
export function parseAmount(raw: string): number {
  let s = (raw || '').replace(/[^\d.,-]/g, '').trim()
  if (!s) return 0
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > lastComma) {
    const decimals = s.length - lastDot - 1
    if (decimals === 3) s = s.replace(/\./g, '')
  }
  const v = Number(s)
  return Number.isFinite(v) ? v : NaN
}

/** Kuruş hassasiyetinde yuvarlar (0.1+0.2 tipi artıkları engeller). */
export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

export function todayISO(): string {
  return toISO(new Date())
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7)
}

const DAY = 86400000

export function daysUntil(iso: string): number {
  const a = fromISO(iso).getTime()
  const b = fromISO(todayISO()).getTime()
  return Math.round((a - b) / DAY)
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = fromISO(iso)
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

export function fmtDateLong(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = fromISO(iso)
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function fmtMonth(key: string): string {
  const d = fromISO(`${key}-01`)
  return d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
}

export function dueLabel(iso: string | null | undefined): { text: string; tone: 'green' | 'amber' | 'red' | 'muted' } {
  if (!iso) return { text: '', tone: 'muted' }
  const diff = daysUntil(iso)
  if (diff === 0) return { text: 'Bugün', tone: 'amber' }
  if (diff === 1) return { text: 'Yarın', tone: 'amber' }
  if (diff < 0) return { text: `${-diff} gün gecikti`, tone: 'red' }
  if (diff <= 3) return { text: `${diff} gün kaldı`, tone: 'amber' }
  return { text: fmtDate(iso), tone: 'muted' }
}

export function initials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function monthRange(key: string): { start: string; end: string } {
  const [y, m] = key.split('-').map(Number)
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 0)
  return { start: toISO(start), end: toISO(end) }
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return toISO(d).slice(0, 7)
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** Tutar alanı geçerli mi (0'dan büyük ve sayı). */
export function amountOk(v: number): boolean {
  return Number.isFinite(v) && v > 0
}
