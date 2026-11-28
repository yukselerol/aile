import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseAmount, money, monthKey, daysUntil, toISO, fromISO, shiftMonth, monthRange } from './format'
import { nextDayOfMonth, monthStats, categoryTotals, upcomingPayments } from './derive'
import type { Bill, Account, Debt, Category, Transaction } from './types'

describe('parseAmount', () => {
  it('Türkçe ondalık ve binlik ayırıcıyı okur', () => {
    expect(parseAmount('1.250,50')).toBe(1250.5)
    expect(parseAmount('1.250')).toBe(1250)
    expect(parseAmount('12,5')).toBe(12.5)
    expect(parseAmount('1250.75')).toBe(1250.75)
    expect(parseAmount('  ₺ 2.000 ')).toBe(2000)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('abc')).toBe(0)
    expect(Number.isNaN(parseAmount('1,250.75'))).toBe(true)
  })

  it('eksiği korur', () => {
    expect(parseAmount('-150,25')).toBe(-150.25)
  })
})

describe('money', () => {
  it('kuruş yoksa yuvarlar', () => {
    expect(money(1250)).toBe('1.250 ₺')
    expect(money(1250.5)).toBe('1.250,50 ₺')
    expect(money(0)).toBe('0 ₺')
  })
  it('null güvenli', () => {
    expect(money(null)).toBe('0 ₺')
  })
})

describe('tarih yardımcıları', () => {
  it('ISO dönüşümü yerel saatte kararlı', () => {
    const d = fromISO('2026-11-28')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(10)
    expect(d.getDate()).toBe(28)
    expect(toISO(d)).toBe('2026-11-28')
  })

  it('ay anahtarı ve kaydırma', () => {
    expect(monthKey('2026-11-28')).toBe('2026-11')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(monthRange('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' })
  })

  it('gün farkı', () => {
    const today = toISO(new Date())
    expect(daysUntil(today)).toBe(0)
  })
})

describe('nextDayOfMonth', () => {
  afterEach(() => vi.useRealTimers())

  it('ay sonunu taşırmaz (31 → şubat)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 1, 10)) // 10 Şubat 2026
    expect(nextDayOfMonth(31)).toBe('2026-02-28')
  })

  it('gün geçtiyse gelecek aya atar', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 28)) // 28 Kasım 2026
    expect(nextDayOfMonth(25)).toBe('2026-12-25')
    expect(nextDayOfMonth(30)).toBe('2026-11-30')
  })
})

const cats: Category[] = [
  { id: 'c1', household_id: 'h', name: 'Market', kind: 'expense', icon: null, plan: 1000, color: null, sort: 0 },
  { id: 'c2', household_id: 'h', name: 'Maaş', kind: 'income', icon: null, plan: null, color: null, sort: 1 }
]

const tx = (id: string, type: 'expense' | 'income', amount: number, date: string, category_id: string | null = 'c1'): Transaction => ({
  id,
  household_id: 'h',
  type,
  amount,
  category_id,
  account_id: null,
  date,
  note: null,
  bill_id: null,
  created_by: null,
  created_at: `${date}T10:00:00Z`
})

describe('aylık özet', () => {
  it('gelir/gider/kalan hesaplar', () => {
    const txs = [tx('1', 'income', 5000, '2026-11-01', 'c2'), tx('2', 'expense', 1200, '2026-11-05'), tx('3', 'expense', 300, '2026-10-31')]
    const s = monthStats(txs, cats, '2026-11')
    expect(s.income).toBe(5000)
    expect(s.expense).toBe(1200)
    expect(s.net).toBe(3800)
    expect(s.plan).toBe(1000)
    expect(s.remaining).toBe(-200)
    expect(categoryTotals(txs, '2026-11').get('c1')).toBe(1200)
  })
})

describe('yaklaşan ödemeler', () => {
  it('ödenmişleri atlar, kart ve borcu ekler', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 28))
    const bills: Bill[] = [
      { id: 'b1', household_id: 'h', name: 'Elektrik', amount: 500, due_date: '2026-11-30', paid: false, recurring: 'monthly', anchor_day: null, category_id: null, account_id: null, created_at: '' },
      { id: 'b2', household_id: 'h', name: 'Su', amount: 200, due_date: '2026-11-20', paid: true, recurring: 'monthly', anchor_day: null, category_id: null, account_id: null, created_at: '' }
    ]
    const accounts: Account[] = [
      { id: 'a1', household_id: 'h', name: 'Bonus', kind: 'credit', bank: null, last4: '1234', credit_limit: 10000, debt: 2000, statement_amount: 1500, statement_day: 15, due_day: 25, color: null, created_at: '' },
      { id: 'a2', household_id: 'h', name: 'Nakit', kind: 'cash', bank: null, last4: null, credit_limit: null, debt: 0, statement_amount: null, statement_day: null, due_day: null, color: null, created_at: '' }
    ]
    const debts: Debt[] = [
      { id: 'd1', household_id: 'h', direction: 'payable', person: 'Ahmet', amount: 300, due_date: '2026-12-02', paid: false, note: null, created_at: '' },
      { id: 'd2', household_id: 'h', direction: 'receivable', person: 'Murat', amount: 400, due_date: null, paid: true, note: null, created_at: '' }
    ]
    const up = upcomingPayments(bills, accounts, debts)
    expect(up.map((u) => u.id)).toEqual(['b1', 'd1', 'a1'].sort((a, b) => (a === 'b1' ? -1 : b === 'b1' ? 1 : 0)))
    const card = up.find((u) => u.kind === 'card')!
    expect(card.amount).toBe(1500)
    expect(card.date).toBe('2026-12-25')
    vi.useRealTimers()
  })
})
