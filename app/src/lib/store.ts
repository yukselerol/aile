import { create } from 'zustand'
import { CLOUD, TABLE_KEYS, backend, uid } from './db'
import {
  DEFAULT_CATEGORIES,
  EMPTY_DATA,
  MEMBER_COLORS,
  SHOP_CATEGORIES,
  type Account,
  type Bill,
  type Category,
  type Data,
  type Debt,
  type ShoppingItem,
  type TableName,
  type Todo,
  type Transaction
} from './types'
import { round2, todayISO } from './format'

export type Status = 'boot' | 'auth' | 'onboarding' | 'ready' | 'error'

type Op = { table: TableName; row: Record<string, unknown>; op: 'upsert' | 'delete'; tries?: number }
const OUTBOX_KEY = 'aile.outbox.v1'
const CACHE_KEY = 'aile.cache.v1'

function readOutbox(): Op[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]') as Op[]
  } catch {
    return []
  }
}
function writeOutbox(ops: Op[]) {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(ops))
}

interface Store {
  status: Status
  error: string | null
  data: Data
  busy: boolean
  pending: number
  online: boolean
  toastMsg: string | null

  init: () => Promise<void>
  refresh: (silent?: boolean) => Promise<void>
  sync: () => Promise<void>
  toast: (msg: string, action?: { label: string; run: () => void }) => void
  toastAction: { label: string; run: () => void } | null

  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<{ needsConfirm: boolean }>
  signOut: () => Promise<void>
  createHousehold: (name: string, memberName?: string) => Promise<void>
  joinHousehold: (code: string) => Promise<void>
  renameMe: (name: string) => Promise<void>
  rotateCode: () => Promise<void>
  removeMember: (id: string) => Promise<void>
  changePassword: (password: string) => Promise<void>
  createMember: (m: { username: string; password: string; name: string }) => Promise<void>
  resetLocal: () => Promise<void>

  addTodo: (t: {
    title: string
    assignee?: string | null
    due?: string | null
    note?: string | null
    is_private?: boolean
  }) => Promise<void>
  toggleTodo: (id: string) => Promise<void>
  patchTodo: (id: string, patch: Partial<Todo>) => Promise<void>
  removeTodo: (id: string) => Promise<void>

  addItem: (i: {
    name: string
    qty?: string | null
    category?: string
    note?: string | null
    link?: string | null
    price?: number | null
  }) => Promise<void>
  toggleItem: (id: string) => Promise<void>
  completeItem: (id: string) => Promise<void>
  patchItem: (id: string, patch: Partial<ShoppingItem>) => Promise<void>
  removeItem: (id: string) => Promise<void>
  clearChecked: () => Promise<void>

  addAccount: (a: Partial<Account> & { name: string }) => Promise<void>
  patchAccount: (id: string, patch: Partial<Account>) => Promise<void>
  removeAccount: (id: string) => Promise<void>

  addShopCat: (name: string) => Promise<void>
  patchShopCat: (id: string, name: string) => Promise<void>
  removeShopCat: (id: string) => Promise<void>
  addCategory: (c: { name: string; kind: 'expense' | 'income'; plan?: number | null }) => Promise<void>
  patchCategory: (id: string, patch: Partial<Category>) => Promise<void>
  removeCategory: (id: string) => Promise<void>

  addTransaction: (t: {
    type: 'expense' | 'income'
    amount: number
    category_id?: string | null
    account_id?: string | null
    date?: string
    note?: string | null
    bill_id?: string | null
  }) => Promise<void>
  removeTransaction: (id: string) => Promise<void>

  addBill: (b: { name: string; amount: number; due_date: string; recurring?: Bill['recurring'] }) => Promise<void>
  patchBill: (id: string, patch: Partial<Bill>) => Promise<void>
  payBill: (id: string, accountId?: string | null) => Promise<void>
  unpayBill: (id: string) => Promise<void>
  removeBill: (id: string) => Promise<void>

  addDebt: (d: { direction: Debt['direction']; person: string; amount: number; due_date?: string | null; note?: string | null }) => Promise<void>
  patchDebt: (id: string, patch: Partial<Debt>) => Promise<void>
  settleDebt: (id: string, paid?: boolean) => Promise<void>
  removeDebt: (id: string) => Promise<void>
}

let toastTimer: ReturnType<typeof setTimeout> | null = null
let unsub: (() => void) | null = null
let refreshing = false
let refreshAgain = false
/** Son saniyelerde yazılan satırlar: refresh bunları sunucudan gelen eski hâliyle ezmesin. */
const recentWrites = new Map<string, number>()

function markDirty(table: TableName, id: string) {
  const now = Date.now()
  recentWrites.set(`${table}:${id}`, now)
  if (recentWrites.size > 200) {
    for (const [k, t] of recentWrites) if (now - t > 10000) recentWrites.delete(k)
  }
}

function readCache(): Data | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const d = JSON.parse(raw) as Data
    return d?.household ? d : null
  } catch {
    return null
  }
}

function writeCache(data: Data) {
  try {
    if (data.household) localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    /* kota dolu olabilir */
  }
}

const TABLES: TableName[] = ['todos', 'items', 'shop_categories', 'accounts', 'categories', 'transactions', 'bills', 'debts']

/** Sunucudan gelen veriyi bekleyen yerel değişikliklerle birleştirir. */
function mergePending(server: Data, local: Data): Data {
  const ops = readOutbox()
  const out = { ...server } as Data
  const now = Date.now()
  for (const t of TABLES) {
    const key = TABLE_KEYS[t]
    const serverList = (server[key] as { id: string }[]) ?? []
    const localList = (local[key] as { id: string }[]) ?? []
    const map = new Map<string, unknown>(serverList.map((r) => [r.id, r]))
    for (const o of ops) {
      if (o.table !== t) continue
      const id = String(o.row.id)
      if (o.op === 'delete') map.delete(id)
      else map.set(id, o.row)
    }
    for (const r of localList) {
      const ts = recentWrites.get(`${t}:${r.id}`)
      if (ts && now - ts < 8000) map.set(r.id, r)
    }
    ;(out as unknown as Record<string, unknown>)[key] = [...map.values()]
  }
  return out
}

export const useStore = create<Store>((set, get) => {
  /* ---------------- yazma yardımcıları ---------------- */

  async function send(table: TableName, row: { id: string }, op: 'upsert' | 'delete') {
    const hid = get().data.household?.id
    if (!hid) return
    markDirty(table, row.id)
    const full = { ...row, household_id: hid }
    try {
      await backend.write(table, full as never, op)
    } catch {
      const ops = readOutbox().filter((o) => !(o.row.id === row.id && o.table === table))
      ops.push({ table, row: full, op, tries: 0 })
      writeOutbox(ops)
      set({ pending: ops.length })
    }
  }

  async function flush() {
    if (!CLOUD || !navigator.onLine) return
    const ops = readOutbox()
    if (!ops.length) return
    const remaining: Op[] = []
    let dropped = 0
    for (const o of ops) {
      try {
        await backend.write(o.table, o.row as never, o.op)
      } catch {
        const tries = (o.tries ?? 0) + 1
        if (tries >= 3) dropped += 1
        else remaining.push({ ...o, tries })
      }
    }
    writeOutbox(remaining)
    set({ pending: remaining.length })
    if (dropped > 0) get().toast(`${dropped} değişiklik gönderilemedi, atlandı`)
  }

  /* ---------------- uzak değişiklikler ---------------- */

  /** Eski evlerde eksik varsayılan kalemleri (örn. Yatırım) bir kez ekler. */
  async function ensureDefaults() {
    const st = get()
    const hid = st.data.household?.id
    if (!hid || !CLOUD) return
    const flag = `aile.migr.v3.${hid}`
    if (localStorage.getItem(flag)) return
    localStorage.setItem(flag, '1')

    // alışveriş kategorileri (tablo sonradan geldi)
    if (!st.data.shopCats?.length) {
      const rows = SHOP_CATEGORIES.map((name, i) => ({ id: uid(), household_id: hid, name, sort: i }))
      for (const r of rows) {
        try {
          await backend.write('shop_categories', r as never, 'upsert')
        } catch {
          /* yoksay */
        }
      }
      set((cur) => ({ data: { ...cur.data, shopCats: rows } }))
    }

    if (!st.data.categories.some((c) => c.name === 'Yatırım')) {
      await get().addCategory({ name: 'Yatırım', kind: 'expense', plan: 5000 })
    }
  }

  function startRealtime() {
    if (!CLOUD || unsub) return
    unsub = backend.onRemoteChange(async () => {
      await flush()
      await get().refresh(true)
    })
  }

  return {
    status: 'boot',
    error: null,
    data: EMPTY_DATA,
    busy: false,
    pending: readOutbox().length,
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    toastMsg: null,
    toastAction: null,

    async init() {
      set({ status: 'boot', error: null, pending: readOutbox().length })
      try {
        if (CLOUD) {
          const user = await backend.authUser()
          if (!user) {
            set({ status: 'auth' })
            return
          }
        }
        const data = await backend.load()
        if (CLOUD && !data.household) {
          set({ data, status: data.me ? 'onboarding' : 'auth' })
          return
        }
        writeCache(data)
        set({ data, status: 'ready' })
        startRealtime()
        void ensureDefaults()
        await flush()
        if (readOutbox().length === 0) await get().refresh(true)
      } catch (e) {
        // Çevrimdışı açılış: son kaydedilen veri varsa uygulamayı yine aç
        const cached = CLOUD ? readCache() : null
        if (cached) {
          set({ data: cached, status: 'ready', online: false })
          get().toast('Çevrimdışı — son kayıtlar gösteriliyor')
          return
        }
        set({ status: 'error', error: e instanceof Error ? e.message : 'Bağlantı kurulamadı' })
      }
    },

    async sync() {
      await flush()
      await get().refresh(true)
    },

    async refresh(silent = false) {
      if (refreshing) {
        refreshAgain = true
        return
      }
      refreshing = true
      if (!silent) set({ busy: true })
      try {
        const server = await backend.load()
        if (server.household) {
          const merged = mergePending(server, get().data)
          writeCache(merged)
          set({ data: merged, status: 'ready' })
        } else if (CLOUD && server.me) {
          // oturum var ama ev yok → onboarding; oturum yoksa dokunma (çıkış ekranı korunur)
          set({ data: server, status: 'onboarding' })
        }
      } catch {
        /* sessiz: çevrimdışı olabilir */
      } finally {
        refreshing = false
        set({ busy: false })
        if (refreshAgain) {
          refreshAgain = false
          void get().refresh(true)
        }
      }
    },

    toast(msg, action) {
      if (toastTimer) clearTimeout(toastTimer)
      set({ toastMsg: msg, toastAction: action ?? null })
      toastTimer = setTimeout(() => set({ toastMsg: null, toastAction: null }), action ? 5200 : 2400)
    },

    async signIn(email, password) {
      await backend.signIn(email, password)
      await get().init()
    },

    async signUp(name, email, password) {
      const res = await backend.signUp(name, email, password)
      if (!res.needsConfirm) await get().init()
      return res
    },

    async signOut() {
      if (unsub) {
        unsub()
        unsub = null
      }
      await backend.signOut()
      set({ data: EMPTY_DATA, status: 'auth' })
    },

    async createHousehold(name, memberName) {
      await backend.createHousehold(name)
      if (memberName?.trim()) await backend.renameMe(memberName)
      const data = await backend.load()
      if (!data.household) throw new Error('Ev oluşturulamadı')
      // varsayılan alışveriş kategorileri
      if (!data.shopCats?.length) {
        const hid = data.household.id
        const rows = SHOP_CATEGORIES.map((name, i) => ({ id: uid(), household_id: hid, name, sort: i }))
        for (const r of rows) {
          try {
            await backend.write('shop_categories', r as never, 'upsert')
          } catch {
            /* yoksay */
          }
        }
        data.shopCats = rows
      }

      // varsayılan kategoriler
      if (!data.categories.length) {
        const hid = data.household.id
        const cats = DEFAULT_CATEGORIES.map((c, i) => ({
          id: uid(),
          household_id: hid,
          name: c.name,
          kind: c.kind,
          icon: c.icon,
          plan: c.plan,
          color: null,
          sort: i
        }))
        for (const c of cats) {
          try {
            await backend.write('categories', c as never, 'upsert')
          } catch {
            /* yoksay */
          }
        }
        data.categories = cats
      }
      set({ data, status: 'ready' })
      startRealtime()
      await get().refresh(true)
    },

    async joinHousehold(code) {
      await backend.joinHousehold(code)
      const data = await backend.load()
      set({ data, status: data.household ? 'ready' : 'onboarding' })
      startRealtime()
      await get().refresh(true)
    },

    async renameMe(name) {
      await backend.renameMe(name)
      const me = get().data.me
      if (me) {
        set((s) => ({
          data: {
            ...s.data,
            me: { ...me, name },
            members: s.data.members.map((m) => (m.id === me.id ? { ...m, name } : m))
          }
        }))
      }
    },

    async changePassword(password) {
      await backend.changePassword(password)
      get().toast('Şifre güncellendi')
    },

    async createMember(m) {
      await backend.createMember(m)
      await get().refresh(true)
      get().toast('Üye eklendi')
    },

    async rotateCode() {
      const code = await backend.rotateCode()
      set((s) => ({
        data: { ...s.data, household: s.data.household ? { ...s.data.household, invite_code: code } : null }
      }))
      get().toast('Yeni ev kodu oluşturuldu')
    },

    async removeMember(id) {
      await backend.removeMember(id)
      set((s) => ({ data: { ...s.data, members: s.data.members.filter((m) => m.id !== id) } }))
      get().toast('Üye evden çıkarıldı')
    },

    async resetLocal() {
      await backend.resetLocal()
      await get().init()
    },

    /* ---------------- yapılacaklar ---------------- */
    async addTodo(t) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const now = new Date().toISOString()
      const row: Todo = {
        id: uid(),
        household_id: hid,
        title: t.title.trim(),
        note: t.note?.trim() || null,
        assignee: t.assignee || null,
        due: t.due || null,
        done: false,
        is_private: !!t.is_private,
        created_by: s.data.me?.id ?? null,
        created_at: now,
        updated_at: now
      }
      set((st) => ({ data: { ...st.data, todos: [row, ...st.data.todos] } }))
      await send('todos', row, 'upsert')
    },

    async toggleTodo(id) {
      const cur = get().data.todos.find((t) => t.id === id)
      if (!cur) return
      const patch = { done: !cur.done, updated_at: new Date().toISOString() }
      set((st) => ({ data: { ...st.data, todos: st.data.todos.map((t) => (t.id === id ? { ...t, ...patch } : t)) } }))
      await send('todos', { ...cur, ...patch }, 'upsert')
    },

    async patchTodo(id, patch) {
      const cur = get().data.todos.find((t) => t.id === id)
      if (!cur) return
      const row = { ...cur, ...patch, updated_at: new Date().toISOString() }
      set((st) => ({ data: { ...st.data, todos: st.data.todos.map((t) => (t.id === id ? row : t)) } }))
      await send('todos', row, 'upsert')
    },

    async removeTodo(id) {
      set((st) => ({ data: { ...st.data, todos: st.data.todos.filter((t) => t.id !== id) } }))
      await send('todos', { id }, 'delete')
    },

    /* ---------------- alışveriş ---------------- */
    async addItem(i) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const now = new Date().toISOString()
      const row: ShoppingItem = {
        id: uid(),
        household_id: hid,
        name: i.name.trim(),
        qty: i.qty?.trim() || null,
        category: i.category || 'Diğer',
        note: i.note?.trim() || null,
        link: i.link?.trim() || null,
        price: i.price && i.price > 0 ? round2(i.price) : null,
        checked: false,
        created_by: s.data.me?.id ?? null,
        created_at: now,
        updated_at: now
      }
      set((st) => ({ data: { ...st.data, items: [...st.data.items, row] } }))
      await send('items', row, 'upsert')
    },

    async toggleItem(id) {
      const cur = get().data.items.find((i) => i.id === id)
      if (!cur) return
      const patch = { checked: !cur.checked, updated_at: new Date().toISOString() }
      set((st) => ({ data: { ...st.data, items: st.data.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) } }))
      await send('items', { ...cur, ...patch }, 'upsert')
    },

    async patchItem(id, patch) {
      const cur = get().data.items.find((i) => i.id === id)
      if (!cur) return
      const row = { ...cur, ...patch, updated_at: new Date().toISOString() }
      set((st) => ({ data: { ...st.data, items: st.data.items.map((i) => (i.id === id ? row : i)) } }))
      await send('items', row, 'upsert')
    },

    async removeItem(id) {
      set((st) => ({ data: { ...st.data, items: st.data.items.filter((i) => i.id !== id) } }))
      await send('items', { id }, 'delete')
    },

    async completeItem(id) {
      const item = get().data.items.find((i) => i.id === id)
      if (!item) return
      set((st) => ({ data: { ...st.data, items: st.data.items.filter((i) => i.id !== id) } }))
      await send('items', { id }, 'delete')

      // Tutar girilmişse market harcaması olarak bütçeye işle
      let txId: string | null = null
      const fiyat = Number(item.price || 0)
      if (fiyat > 0) {
        const market = get().data.categories.find((c) => c.kind === 'expense' && c.name === 'Market')
        const before = new Set(get().data.transactions.map((t) => t.id))
        await get().addTransaction({
          type: 'expense',
          amount: fiyat,
          category_id: market?.id ?? null,
          date: todayISO(),
          note: `${item.name} (alışveriş)`
        })
        const yeni = get().data.transactions.find((t) => !before.has(t.id))
        txId = yeni?.id ?? null
      }

      get().toast(
        fiyat > 0 ? `${item.name} alındı · ${fiyat.toLocaleString('tr-TR')} ₺ bütçeye işlendi` : `${item.name} listeden çıkarıldı`,
        {
          label: 'Geri al',
          run: () => {
            if (txId) void get().removeTransaction(txId)
            void get().addItem({
              name: item.name,
              qty: item.qty,
              category: item.category,
              note: item.note,
              link: item.link,
              price: item.price
            })
          }
        }
      )
    },

    async clearChecked() {
      const checked = get().data.items.filter((i) => i.checked)
      set((st) => ({ data: { ...st.data, items: st.data.items.filter((i) => !i.checked) } }))
      for (const i of checked) await send('items', { id: i.id }, 'delete')
    },

    /* ---------------- hesaplar ---------------- */
    async addAccount(a) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const row: Account = {
        id: uid(),
        household_id: hid,
        name: a.name.trim(),
        kind: a.kind ?? 'credit',
        bank: a.bank ?? null,
        last4: a.last4 ?? null,
        credit_limit: a.credit_limit ?? null,
        debt: a.debt ?? 0,
        statement_amount: a.statement_amount ?? null,
        statement_day: a.statement_day ?? null,
        due_day: a.due_day ?? null,
        color: a.color ?? MEMBER_COLORS[Math.floor(Math.random() * MEMBER_COLORS.length)],
        created_at: new Date().toISOString()
      }
      set((st) => ({ data: { ...st.data, accounts: [...st.data.accounts, row] } }))
      await send('accounts', row, 'upsert')
    },

    async patchAccount(id, patch) {
      const cur = get().data.accounts.find((a) => a.id === id)
      if (!cur) return
      const row = { ...cur, ...patch }
      set((st) => ({ data: { ...st.data, accounts: st.data.accounts.map((a) => (a.id === id ? row : a)) } }))
      await send('accounts', row, 'upsert')
    },

    async removeAccount(id) {
      set((st) => ({ data: { ...st.data, accounts: st.data.accounts.filter((a) => a.id !== id) } }))
      await send('accounts', { id }, 'delete')
    },

    /* ---------------- alışveriş kategorileri ---------------- */
    async addShopCat(name) {
      const s = get()
      const hid = s.data.household?.id
      const temiz = name.trim()
      if (!hid || !temiz) return
      if (s.data.shopCats.some((c) => c.name.toLowerCase() === temiz.toLowerCase())) {
        get().toast('Bu kategori zaten var')
        return
      }
      const row = { id: uid(), household_id: hid, name: temiz, sort: s.data.shopCats.length }
      set((st) => ({ data: { ...st.data, shopCats: [...st.data.shopCats, row] } }))
      await send('shop_categories', row, 'upsert')
      get().toast('Kategori eklendi')
    },

    async patchShopCat(id, name) {
      const cur = get().data.shopCats.find((c) => c.id === id)
      const temiz = name.trim()
      if (!cur || !temiz) return
      const row = { ...cur, name: temiz }
      set((st) => ({ data: { ...st.data, shopCats: st.data.shopCats.map((c) => (c.id === id ? row : c)) } }))
      await send('shop_categories', row, 'upsert')
    },

    async removeShopCat(id) {
      set((st) => ({ data: { ...st.data, shopCats: st.data.shopCats.filter((c) => c.id !== id) } }))
      await send('shop_categories', { id }, 'delete')
      get().toast('Kategori silindi')
    },

    /* ---------------- kategoriler ---------------- */
    async addCategory(c) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const row: Category = {
        id: uid(),
        household_id: hid,
        name: c.name.trim(),
        kind: c.kind,
        plan: c.plan ?? null,
        icon: null,
        color: null,
        sort: s.data.categories.length
      }
      set((st) => ({ data: { ...st.data, categories: [...st.data.categories, row] } }))
      await send('categories', row, 'upsert')
    },

    async patchCategory(id, patch) {
      const cur = get().data.categories.find((c) => c.id === id)
      if (!cur) return
      const row = { ...cur, ...patch }
      set((st) => ({ data: { ...st.data, categories: st.data.categories.map((c) => (c.id === id ? row : c)) } }))
      await send('categories', row, 'upsert')
    },

    async removeCategory(id) {
      set((st) => ({ data: { ...st.data, categories: st.data.categories.filter((c) => c.id !== id) } }))
      await send('categories', { id }, 'delete')
    },

    /* ---------------- harcama / gelir ---------------- */
    async addTransaction(t) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const row: Transaction = {
        id: uid(),
        household_id: hid,
        type: t.type,
        amount: round2(t.amount),
        category_id: t.category_id ?? null,
        account_id: t.account_id ?? null,
        date: t.date || todayISO(),
        note: t.note?.trim() || null,
        bill_id: t.bill_id ?? null,
        created_by: s.data.me?.id ?? null,
        created_at: new Date().toISOString()
      }
      let accounts = s.data.accounts
      if (row.type === 'expense' && row.account_id) {
        const acc = accounts.find((a) => a.id === row.account_id)
        if (acc && acc.kind === 'credit') {
          const upd = { ...acc, debt: round2(Math.max(0, Number(acc.debt || 0) + row.amount)) }
          accounts = accounts.map((a) => (a.id === acc.id ? upd : a))
          await send('accounts', upd, 'upsert')
        }
      }
      set((st) => ({ data: { ...st.data, accounts, transactions: [row, ...st.data.transactions] } }))
      await send('transactions', row, 'upsert')
    },

    async removeTransaction(id) {
      const s = get()
      const tx = s.data.transactions.find((t) => t.id === id)
      let accounts = s.data.accounts
      // Kredi kartından yapılan harcama silinirse kart borcu geri düşer
      if (tx && tx.type === 'expense' && tx.account_id) {
        const acc = accounts.find((a) => a.id === tx.account_id)
        if (acc && acc.kind === 'credit') {
          const upd = { ...acc, debt: round2(Math.max(0, Number(acc.debt || 0) - Number(tx.amount))) }
          accounts = accounts.map((a) => (a.id === acc.id ? upd : a))
          await send('accounts', upd, 'upsert')
        }
      }
      set((st) => ({
        data: {
          ...st.data,
          accounts,
          transactions: st.data.transactions.filter((t) => t.id !== id)
        }
      }))
      await send('transactions', { id }, 'delete')
    },

    /* ---------------- faturalar ---------------- */
    async addBill(b) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const row: Bill = {
        id: uid(),
        household_id: hid,
        name: b.name.trim(),
        amount: round2(b.amount),
        due_date: b.due_date,
        paid: false,
        recurring: b.recurring ?? 'monthly',
        anchor_day: Number(b.due_date.slice(8, 10)) || null,
        category_id: s.data.categories.find((c) => c.kind === 'expense' && c.name === 'Fatura')?.id ?? null,
        account_id: null,
        created_at: new Date().toISOString()
      }
      set((st) => ({ data: { ...st.data, bills: [...st.data.bills, row] } }))
      await send('bills', row, 'upsert')
    },

    async patchBill(id, patch) {
      const cur = get().data.bills.find((b) => b.id === id)
      if (!cur) return
      const row = { ...cur, ...patch }
      set((st) => ({ data: { ...st.data, bills: st.data.bills.map((b) => (b.id === id ? row : b)) } }))
      await send('bills', row, 'upsert')
    },

    async payBill(id, accountId) {
      const cur = get().data.bills.find((b) => b.id === id)
      if (!cur || cur.paid) return
      await get().patchBill(id, { paid: true, account_id: accountId ?? cur.account_id })
      const cat = cur.category_id
        ? get().data.categories.find((c) => c.id === cur.category_id)
        : get().data.categories.find((c) => c.name === 'Fatura' && c.kind === 'expense')
      await get().addTransaction({
        type: 'expense',
        amount: cur.amount,
        category_id: cat?.id ?? null,
        account_id: accountId ?? cur.account_id ?? null,
        date: todayISO(),
        note: cur.name,
        bill_id: cur.id
      })
    },

    async unpayBill(id) {
      const s = get()
      const linked = s.data.transactions.filter((t) => t.bill_id === id)
      const cur = s.data.bills.find((b) => b.id === id)
      if (!cur) return
      await get().patchBill(id, { paid: false })
      for (const t of linked) await get().removeTransaction(t.id)
    },

    async removeBill(id) {
      set((st) => ({ data: { ...st.data, bills: st.data.bills.filter((b) => b.id !== id) } }))
      await send('bills', { id }, 'delete')
    },

    /* ---------------- alacak / verecek ---------------- */
    async addDebt(d) {
      const s = get()
      const hid = s.data.household?.id
      if (!hid) return
      const row: Debt = {
        id: uid(),
        household_id: hid,
        direction: d.direction,
        person: d.person.trim(),
        amount: round2(d.amount),
        due_date: d.due_date ?? null,
        paid: false,
        note: d.note?.trim() || null,
        created_at: new Date().toISOString()
      }
      set((st) => ({ data: { ...st.data, debts: [...st.data.debts, row] } }))
      await send('debts', row, 'upsert')
    },

    async patchDebt(id, patch) {
      const cur = get().data.debts.find((d) => d.id === id)
      if (!cur) return
      const row = { ...cur, ...patch }
      set((st) => ({ data: { ...st.data, debts: st.data.debts.map((d) => (d.id === id ? row : d)) } }))
      await send('debts', row, 'upsert')
    },

    async settleDebt(id, paid) {
      const cur = get().data.debts.find((d) => d.id === id)
      if (!cur) return
      const next = paid ?? !cur.paid
      if (next === cur.paid) return
      await get().patchDebt(id, { paid: next })
      if (next) {
        await get().addTransaction({
          type: cur.direction === 'receivable' ? 'income' : 'expense',
          amount: cur.amount,
          category_id: null,
          date: todayISO(),
          note: `${cur.person} — ${cur.direction === 'receivable' ? 'tahsilat' : 'ödeme'}`
        })
      }
    },

    async removeDebt(id) {
      set((st) => ({ data: { ...st.data, debts: st.data.debts.filter((d) => d.id !== id) } }))
      await send('debts', { id }, 'delete')
    }
  }
})

/* --------- çevrimiçi/çevrimdışı --------- */
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    useStore.setState({ online: true })
    void useStore.getState().sync()
  })
  window.addEventListener('offline', () => useStore.setState({ online: false }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && useStore.getState().status === 'ready') {
      void useStore.getState().refresh(true)
    }
  })
}
