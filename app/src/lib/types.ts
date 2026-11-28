export type ID = string
export type ISODate = string // YYYY-MM-DD

export interface Household {
  id: string
  name: string
  invite_code: string
}

export interface Member {
  id: string
  household_id: string
  name: string
  color: string
  /** 'admin' evi kuran/yöneten kişi: kodu yeniler, üye çıkarır. */
  role?: 'admin' | 'member'
  email?: string | null
}

export interface Todo {
  id: string
  household_id: string
  title: string
  note: string | null
  assignee: string | null
  due: ISODate | null
  done: boolean
  /** true ise yalnız oluşturan kişi görür (sunucuda RLS ile korunur). */
  is_private: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface ShoppingItem {
  id: string
  household_id: string
  name: string
  qty: string | null
  category: string
  note: string | null
  /** Ürün linki (mağaza sayfası, isteğe bağlı) */
  link: string | null
  /** Tahmini tutar; alınınca bütçeye gider olarak işlenir */
  price: number | null
  checked: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface ShopCategory {
  id: string
  household_id: string
  name: string
  sort: number
}

export type AccountKind = 'credit' | 'debit' | 'cash'

export interface Account {
  id: string
  household_id: string
  name: string
  kind: AccountKind
  bank: string | null
  last4: string | null
  credit_limit: number | null
  debt: number
  statement_amount: number | null
  statement_day: number | null
  due_day: number | null
  color: string | null
  created_at: string
}

export interface Category {
  id: string
  household_id: string
  name: string
  kind: 'expense' | 'income'
  icon: string | null
  plan: number | null
  color: string | null
  sort: number
}

export interface Transaction {
  id: string
  household_id: string
  type: 'expense' | 'income'
  amount: number
  category_id: string | null
  account_id: string | null
  date: ISODate
  note: string | null
  bill_id: string | null
  created_by: string | null
  created_at: string
}

export interface Bill {
  id: string
  household_id: string
  name: string
  amount: number
  due_date: ISODate
  paid: boolean
  recurring: 'none' | 'monthly' | 'yearly'
  /** Faturanın asıl günü (31 Ocak → 28 Şubat → 31 Mart kaymasın diye) */
  anchor_day: number | null
  category_id: string | null
  account_id: string | null
  created_at: string
}

export interface Debt {
  id: string
  household_id: string
  direction: 'receivable' | 'payable'
  person: string
  amount: number
  due_date: ISODate | null
  paid: boolean
  note: string | null
  created_at: string
}

export type TableName =
  | 'todos'
  | 'items'
  | 'shop_categories'
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'bills'
  | 'debts'

export interface Data {
  household: Household | null
  me: Member | null
  members: Member[]
  todos: Todo[]
  items: ShoppingItem[]
  shopCats: ShopCategory[]
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  bills: Bill[]
  debts: Debt[]
}

export const EMPTY_DATA: Data = {
  household: null,
  me: null,
  members: [],
  todos: [],
  items: [],
  shopCats: [],
  accounts: [],
  categories: [],
  transactions: [],
  bills: [],
  debts: []
}

export type Row = { id: string; household_id: string } & Record<string, unknown>

export const MEMBER_COLORS = [
  '#0f766e',
  '#0f8a5f',
  '#d97706',
  '#db2777',
  '#0891b2',
  '#7c3aed',
  '#c2410c',
  '#15803d'
]

/** Alışveriş listesi kategorileri (gıda + genel). Özel kategori de yazılabilir. */
export const SHOP_CATEGORIES = [
  'Manav',
  'Kasap',
  'Süt & Kahvaltılık',
  'Bakkal',
  'Donmuş',
  'İçecek',
  'Temizlik',
  'Kişisel Bakım',
  'Oyuncak',
  'Kitap',
  'Kıyafet',
  'Elektronik',
  'Ev & Dekor',
  'Bebek',
  'Evcil Hayvan',
  'Hediye',
  'Diğer'
]

export const DEFAULT_CATEGORIES: { name: string; kind: 'expense' | 'income'; plan: number | null; icon: string }[] = [
  { name: 'Market', kind: 'expense', plan: 6000, icon: 'cart' },
  { name: 'Fatura', kind: 'expense', plan: 2500, icon: 'receipt' },
  { name: 'Kira', kind: 'expense', plan: 15000, icon: 'home' },
  { name: 'Ulaşım', kind: 'expense', plan: 2000, icon: 'car' },
  { name: 'Sağlık', kind: 'expense', plan: 1000, icon: 'heart' },
  { name: 'Eğitim', kind: 'expense', plan: 1500, icon: 'book' },
  { name: 'Giyim', kind: 'expense', plan: 1000, icon: 'shirt' },
  { name: 'Eğlence', kind: 'expense', plan: 1500, icon: 'sparkles' },
  { name: 'Yatırım', kind: 'expense', plan: 5000, icon: 'trending' },
  { name: 'Diğer', kind: 'expense', plan: 1000, icon: 'more' },
  { name: 'Maaş', kind: 'income', plan: 40000, icon: 'wallet' },
  { name: 'Ek Gelir', kind: 'income', plan: 0, icon: 'plus' }
]
