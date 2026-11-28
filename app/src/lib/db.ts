import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_CATEGORIES,
  EMPTY_DATA,
  MEMBER_COLORS,
  SHOP_CATEGORIES,
  type Data,
  type Household,
  type Member,
  type Row,
  type TableName
} from './types'
import { uid } from './format'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

/** Supabase anahtarları varsa bulut, yoksa yerel (tek cihaz) mod. */
export const CLOUD = Boolean(SUPABASE_URL && SUPABASE_KEY)

export interface AuthUser {
  id: string
  email?: string
}

export interface Backend {
  mode: 'cloud' | 'local'
  authUser(): Promise<AuthUser | null>
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<{ needsConfirm: boolean }>
  signOut(): Promise<void>
  load(): Promise<Data>
  write(table: TableName, row: Row, op: 'upsert' | 'delete'): Promise<void>
  onRemoteChange(cb: () => void): () => void
  createHousehold(name: string): Promise<void>
  joinHousehold(code: string): Promise<void>
  renameMe(name: string): Promise<void>
  rotateCode(): Promise<string>
  removeMember(id: string): Promise<void>
  changePassword(password: string): Promise<void>
  createMember(m: { username: string; password: string; name: string }): Promise<void>
  resetLocal(): Promise<void>
  exportAll(): Promise<unknown>
}

/* ------------------------------------------------------------------ */
/*  Yerel (tek cihaz) arka uç                                          */
/* ------------------------------------------------------------------ */

const LOCAL_KEY = 'aile.local.v1'

type LocalDB = Data

function seedLocal(): LocalDB {
  const hid = 'local-household'
  const me: Member = {
    id: 'local-me',
    household_id: hid,
    name: 'Sen',
    color: MEMBER_COLORS[0],
    role: 'admin'
  }
  return {
    household: { id: hid, name: 'Ailem', invite_code: 'YEREL' },
    me,
    members: [me],
    todos: [],
    items: [],
    shopCats: SHOP_CATEGORIES.map((name, i) => ({ id: `local-shopcat-${i}`, household_id: hid, name, sort: i })),
    accounts: [],
    categories: DEFAULT_CATEGORIES.map((c, i) => ({
      id: `local-cat-${i}`,
      household_id: hid,
      name: c.name,
      kind: c.kind,
      icon: c.icon,
      plan: c.plan,
      color: null,
      sort: i
    })),
    transactions: [],
    bills: [],
    debts: []
  }
}

function readLocal(): LocalDB {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (!raw) return seedLocal()
    const parsed = JSON.parse(raw) as LocalDB
    if (!parsed.household) return seedLocal()
    const merged = { ...EMPTY_DATA, ...parsed }
    if (!merged.shopCats?.length) {
      merged.shopCats = SHOP_CATEGORIES.map((name, i) => ({ id: `local-shopcat-${i}`, household_id: parsed.household!.id, name, sort: i }))
    }
    return merged
  } catch {
    return seedLocal()
  }
}

function writeLocal(db: LocalDB) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(db))
}

const localBackend: Backend = {
  mode: 'local',
  async authUser() {
    return { id: 'local-me' }
  },
  async signIn() {
    /* yerel modda oturum yok */
  },
  async signUp() {
    return { needsConfirm: false }
  },
  async signOut() {
    /* yerel modda oturum yok */
  },
  async load() {
    return readLocal()
  },
  async write(table, row, op) {
    const db = readLocal()
    const list = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table] ?? []
    const next =
      op === 'delete'
        ? list.filter((r) => r.id !== row.id)
        : (() => {
            const i = list.findIndex((r) => r.id === row.id)
            if (i >= 0) {
              const copy = [...list]
              copy[i] = { ...copy[i], ...row }
              return copy
            }
            return [...list, row]
          })()
    ;(db as unknown as Record<string, unknown>)[table] = next
    writeLocal(db)
  },
  onRemoteChange() {
    return () => {}
  },
  async createHousehold(name) {
    const db = readLocal()
    db.household = { ...db.household!, name }
    writeLocal(db)
  },
  async joinHousehold() {
    /* yerel modda katılım yok */
  },
  async changePassword() {
    /* yerel modda hesap yok */
  },
  async createMember() {
    throw new Error('Üye ekleme yalnız bulut modunda çalışır')
  },
  async rotateCode() {
    const db = readLocal()
    const code = Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
    db.household = { ...db.household!, invite_code: code }
    writeLocal(db)
    return code
  },
  async removeMember(id) {
    const db = readLocal()
    db.members = db.members.filter((m) => m.id !== id)
    writeLocal(db)
  },
  async renameMe(name) {
    const db = readLocal()
    db.me = { ...db.me!, name }
    db.members = db.members.map((m) => (m.id === db.me!.id ? { ...m, name } : m))
    writeLocal(db)
  },
  async resetLocal() {
    writeLocal(seedLocal())
  },
  async exportAll() {
    return readLocal()
  }
}

/* ------------------------------------------------------------------ */
/*  Supabase (bulut / senkron) arka uç                                 */
/* ------------------------------------------------------------------ */

let sb: SupabaseClient | null = null

function client(): SupabaseClient {
  if (!sb) {
    sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  }
  return sb
}

export const TABLE_KEYS: Record<TableName, keyof Data> = {
  todos: 'todos',
  items: 'items',
  shop_categories: 'shopCats',
  accounts: 'accounts',
  categories: 'categories',
  transactions: 'transactions',
  bills: 'bills',
  debts: 'debts'
}

async function loadCloud(): Promise<Data> {
  const c = client()
  const {
    data: { user }
  } = await c.auth.getUser()
  if (!user) return EMPTY_DATA

  const { data: prof, error: pErr } = await c.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (pErr) throw pErr

  const baseMember: Member = {
    id: user.id,
    household_id: prof?.household_id ?? '',
    name: prof?.name || user.email?.split('@')[0] || 'Üye',
    color: prof?.color || MEMBER_COLORS[0],
    role: prof?.role === 'admin' ? 'admin' : 'member',
    email: user.email
  }

  if (!prof?.household_id) {
    return { ...EMPTY_DATA, me: baseMember, members: [baseMember] }
  }

  const [hhRes, memRes, ...rest] = await Promise.all([
    c.from('households').select('*').eq('id', prof.household_id).maybeSingle(),
    c.from('profiles').select('*').eq('household_id', prof.household_id),
    ...(Object.keys(TABLE_KEYS) as TableName[]).map((t) => c.from(t).select('*').eq('household_id', prof.household_id))
  ])

  if (hhRes.error) throw hhRes.error
  if (memRes.error) throw memRes.error
  rest.forEach((r: { error: unknown }) => {
    if (r.error) throw r.error
  })

  const data: Data = {
    ...EMPTY_DATA,
    household: (hhRes.data as Household) ?? null,
    me: baseMember,
    members: ((memRes.data as Member[]) ?? []).map((m) => ({ ...m, email: null }))
  }
  ;(Object.keys(TABLE_KEYS) as TableName[]).forEach((t, i) => {
    ;(data as unknown as Record<string, unknown>)[TABLE_KEYS[t]] = rest[i].data ?? []
  })
  return data
}

const cloudBackend: Backend = {
  mode: 'cloud',
  async authUser() {
    const { data } = await client().auth.getUser()
    if (!data.user) return null
    return { id: data.user.id, email: data.user.email }
  },
  async signIn(email, password) {
    const raw = email.trim()
    const mail = raw.includes('@') ? raw : `${raw.toLowerCase()}@aile.local`
    const { error } = await client().auth.signInWithPassword({ email: mail, password })
    if (error) throw new Error(trAuth(error.message))
  },
  async signUp(name, email, password) {
    const { data, error } = await client().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() } }
    })
    if (error) throw new Error(trAuth(error.message))
    return { needsConfirm: !data.session }
  },
  async signOut() {
    await client().auth.signOut()
  },
  async load() {
    return loadCloud()
  },
  async write(table, row, op) {
    const c = client()
    if (op === 'delete') {
      const { error } = await c.from(table).delete().eq('id', row.id)
      if (error) throw error
      return
    }
    const { error } = await c.from(table).upsert(row, { onConflict: 'id' })
    if (error) throw error
  },
  onRemoteChange(cb) {
    const c = client()
    let timer: ReturnType<typeof setTimeout> | null = null
    const debounced = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(cb, 350)
    }
    const channel = c
      .channel('aile-db')
      .on('postgres_changes', { event: '*', schema: 'public' }, debounced)
      .subscribe()
    return () => {
      if (timer) clearTimeout(timer)
      c.removeChannel(channel)
    }
  },
  async createHousehold(name) {
    const { error } = await client().rpc('create_household', { p_name: name.trim() })
    if (error) throw new Error(trAuth(error.message))
  },
  async joinHousehold(code) {
    const { error } = await client().rpc('join_household', { p_code: code.trim().toUpperCase() })
    if (error) throw new Error(trAuth(error.message))
  },
  async createMember(m) {
    const res = await client().functions.invoke('create-member', { body: m })
    if (res.error) {
      let msg = res.error.message
      try {
        const j = await (res.error as unknown as { context?: { json?: () => Promise<{ error?: string }> } }).context?.json?.()
        if (j?.error) msg = j.error
      } catch {
        /* yoksay */
      }
      throw new Error(msg)
    }
    const d = res.data as { error?: string } | null
    if (d?.error) throw new Error(d.error)
  },
  async changePassword(password) {
    const { error } = await client().auth.updateUser({ password })
    if (error) throw new Error(trAuth(error.message))
  },
  async rotateCode() {
    const { data, error } = await client().rpc('rotate_invite_code')
    if (error) throw new Error(trAuth(error.message))
    return String(data)
  },
  async removeMember(id) {
    const { error } = await client().rpc('remove_member', { p_id: id })
    if (error) throw new Error(trAuth(error.message))
  },
  async renameMe(name) {
    const { data } = await client().auth.getUser()
    if (!data.user) throw new Error('Oturum bulunamadı')
    const { error } = await client().from('profiles').update({ name: name.trim() }).eq('id', data.user.id)
    if (error) throw error
  },
  async resetLocal() {
    /* bulut modunda karşılığı yok */
  },
  async exportAll() {
    return loadCloud()
  }
}

function trAuth(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-posta veya şifre hatalı.'
  if (m.includes('email not confirmed')) return 'E-posta adresi henüz onaylanmadı. Gelen kutunu kontrol et.'
  if (m.includes('user already registered')) return 'Bu e-posta ile zaten bir hesap var.'
  if (m.includes('password should be at least')) return 'Şifre en az 6 karakter olmalı.'
  if (m.includes('rate limit')) return 'Çok fazla deneme. Birkaç dakika sonra tekrar dene.'
  if (m.includes('kod bulunamadı')) return 'Ev kodu bulunamadı. Kodu kontrol et.'
  if (m.includes('duplicate key')) return 'Bu kayıt zaten var.'
  return msg
}

export const backend: Backend = CLOUD ? cloudBackend : localBackend
export { uid }
