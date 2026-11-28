import type { Account, Bill, Category, Debt, Transaction } from './types'
import { monthKey, todayISO, toISO } from './format'

export interface MonthStats {
  income: number
  expense: number
  net: number
  remaining: number
  plan: number
}

export function monthTransactions(txs: Transaction[], month: string): Transaction[] {
  return txs.filter((t) => monthKey(t.date) === month)
}

export function monthStats(txs: Transaction[], categories: Category[], month: string): MonthStats {
  const list = monthTransactions(txs, month)
  const income = list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const expense = list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
  const plan = categories.filter((c) => c.kind === 'expense').reduce((s, c) => s + Number(c.plan || 0), 0)
  return { income, expense, net: income - expense, remaining: plan - expense, plan }
}

export function categoryTotals(txs: Transaction[], month: string): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of monthTransactions(txs, month)) {
    if (t.type !== 'expense') continue
    const k = t.category_id || 'none'
    m.set(k, (m.get(k) ?? 0) + Number(t.amount))
  }
  return m
}

export function nextDayOfMonth(day: number): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const d = now.getDate()
  const lastThis = new Date(y, m + 1, 0).getDate()
  const clamped = Math.min(Math.max(day, 1), lastThis)
  if (clamped >= d) return toISO(new Date(y, m, clamped))
  const lastNext = new Date(y, m + 2, 0).getDate()
  return toISO(new Date(y, m + 1, Math.min(Math.max(day, 1), lastNext)))
}

export interface Upcoming {
  id: string
  title: string
  sub?: string
  amount: number
  date: string | null
  kind: 'bill' | 'card' | 'debt'
}

export function upcomingPayments(bills: Bill[], accounts: Account[], debts: Debt[]): Upcoming[] {
  const out: Upcoming[] = []
  for (const b of bills) {
    if (b.paid) continue
    out.push({ id: b.id, title: b.name, sub: 'Fatura', amount: Number(b.amount), date: b.due_date, kind: 'bill' })
  }
  for (const a of accounts) {
    if (a.kind !== 'credit') continue
    const amount = Number(a.statement_amount ?? a.debt ?? 0)
    if (amount <= 0) continue
    const day = a.due_day ?? a.statement_day ?? 25
    out.push({
      id: a.id,
      title: `${a.name} son ödeme`,
      sub: a.last4 ? `•••• ${a.last4}` : 'Kredi kartı',
      amount,
      date: nextDayOfMonth(day),
      kind: 'card'
    })
  }
  for (const d of debts) {
    if (d.paid) continue
    out.push({
      id: d.id,
      title: d.person,
      sub: d.direction === 'receivable' ? 'Alacak' : 'Verecek',
      amount: Number(d.amount),
      date: d.due_date,
      kind: 'debt'
    })
  }
  out.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
  return out
}

export function isToday(iso: string | null): boolean {
  return iso === todayISO()
}

export function isOverdue(iso: string | null): boolean {
  return !!iso && iso < todayISO()
}
