const KEY = 'aile.pin.v1'
const LOCKED_AT = 'aile.pin.lockedAt'

interface PinRecord {
  salt: string
  hash: string
  len: number
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return toHex(digest)
}

/** Kayıtlı PIN uzunluğu (giriş ekranı otomatik gönderim için). */
export function pinLength(): number {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return 0
    return (JSON.parse(raw) as PinRecord).len || 0
  } catch {
    return 0
  }
}

export function hasPin(): boolean {
  try {
    return !!localStorage.getItem(KEY)
  } catch {
    return false
  }
}

export async function setPin(pin: string): Promise<void> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(8)).buffer)
  const hash = await sha256(`${salt}:${pin}`)
  localStorage.setItem(KEY, JSON.stringify({ salt, hash, len: pin.length } satisfies PinRecord))
  sessionStorage.removeItem(LOCKED_AT)
}

export async function checkPin(pin: string): Promise<boolean> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return true
    const rec = JSON.parse(raw) as PinRecord
    const hash = await sha256(`${rec.salt}:${pin}`)
    return hash === rec.hash
  } catch {
    return false
  }
}

export function clearPin(): void {
  localStorage.removeItem(KEY)
}

/** Uygulama arka planda bu süreden fazla kalırsa tekrar kilit ister (ms). */
export const LOCK_AFTER_MS = 2 * 60 * 1000

export function markBackgrounded(): void {
  if (hasPin()) sessionStorage.setItem(LOCKED_AT, String(Date.now()))
}

/** Arka plandan dönüşte kilit gerekiyor mu? */
export function shouldLockOnResume(): boolean {
  if (!hasPin()) return false
  const at = Number(sessionStorage.getItem(LOCKED_AT) || 0)
  return !!at && Date.now() - at > LOCK_AFTER_MS
}

export function clearLockedAt(): void {
  sessionStorage.removeItem(LOCKED_AT)
}
