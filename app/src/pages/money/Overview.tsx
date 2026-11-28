import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Receipt, Wallet, TrendingDown, TrendingUp, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store'
import { categoryTotals, monthStats, monthTransactions, upcomingPayments } from '../../lib/derive'
import { currentMonthKey, fmtMonth, fmtDate, money, monthKey, shiftMonth } from '../../lib/format'
import { EmptyState, confirmAction } from '../../components/ui'
import { BillSheet } from '../../components/forms'

export function MonthNav({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isNow = value === currentMonthKey()
  return (
    <div className="flex items-center justify-between mb-3">
      <button className="icon-btn" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Önceki ay" type="button" style={{ width: 34, height: 34 }}>
        <ChevronLeft size={17} />
      </button>
      <button className="text-[14px] font-semibold capitalize" onClick={() => onChange(currentMonthKey())} type="button">
        {fmtMonth(value)}
        {!isNow && <span className="ml-2 badge badge-brand">bu ay</span>}
      </button>
      <button className="icon-btn" onClick={() => onChange(shiftMonth(value, 1))} aria-label="Sonraki ay" type="button" style={{ width: 34, height: 34 }}>
        <ChevronRight size={17} />
      </button>
    </div>
  )
}

export default function Overview({ onAdd }: { onAdd: () => void }) {
  const data = useStore((s) => s.data)
  const removeTransaction = useStore((s) => s.removeTransaction)
  const [month, setMonth] = useState(currentMonthKey())
  const [billOpen, setBillOpen] = useState(false)

  const stats = useMemo(() => monthStats(data.transactions, data.categories, month), [data.transactions, data.categories, month])
  const totals = useMemo(() => categoryTotals(data.transactions, month), [data.transactions, month])
  const txs = useMemo(
    () =>
      [...monthTransactions(data.transactions, month)].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)).slice(0, 8),
    [data.transactions, month]
  )
  const upcoming = useMemo(() => upcomingPayments(data.bills, data.accounts, data.debts).slice(0, 3), [data.bills, data.accounts, data.debts])
  const catName = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? 'Diğer'

  // son 6 ayın gider trendi
  const trend = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, -(5 - i)))
    return months.map((m) => {
      const toplam = data.transactions
        .filter((t) => t.type === 'expense' && monthKey(t.date) === m)
        .reduce((sum, t) => sum + Number(t.amount), 0)
      return { m, toplam }
    })
  }, [data.transactions, month])
  const trendMax = Math.max(...trend.map((t) => t.toplam), 1)
  const spendPct = stats.plan > 0 ? Math.min(100, (stats.expense / stats.plan) * 100) : 0

  return (
    <div>
      <MonthNav value={month} onChange={setMonth} />

      <div className="card card-pad">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="stat-label">Bu ay kalan</div>
            <div className="text-[30px] font-bold tracking-tight num" style={{ color: stats.remaining < 0 ? 'var(--red)' : 'var(--text)' }}>
              {money(stats.remaining)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11.5px] font-semibold" style={{ color: 'var(--muted)' }}>
              plan {money(stats.plan)}
            </div>
            <div className="text-[11.5px] font-semibold" style={{ color: 'var(--muted)' }}>
              harcanan {money(stats.expense)}
            </div>
          </div>
        </div>
        <div className="bar mt-3">
          <i style={{ width: `${spendPct}%`, background: stats.remaining < 0 ? 'var(--red)' : 'var(--brand)' }} />
        </div>
      </div>

      <div className="stat-grid mt-2.5">
        <div className="stat" style={{ background: 'var(--green-soft)', borderColor: 'transparent' }}>
          <div className="stat-label flex items-center gap-1" style={{ color: 'var(--green)' }}>
            <TrendingUp size={12} /> Gelir
          </div>
          <div className="stat-value num" style={{ color: 'var(--green)' }}>
            {money(stats.income)}
          </div>
        </div>
        <div className="stat" style={{ background: 'var(--red-soft)', borderColor: 'transparent' }}>
          <div className="stat-label flex items-center gap-1" style={{ color: 'var(--red)' }}>
            <TrendingDown size={12} /> Gider
          </div>
          <div className="stat-value num" style={{ color: 'var(--red)' }}>
            {money(stats.expense)}
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Son 6 ay gider</span>
        </div>
        <div className="card card-pad">
          <div className="flex items-end justify-between gap-2" style={{ height: 96 }}>
            {trend.map((t) => {
              const h = Math.max(4, Math.round((t.toplam / trendMax) * 84))
              const secili = t.m === month
              return (
                <button
                  key={t.m}
                  type="button"
                  className="flex-1 flex flex-col items-center justify-end gap-1"
                  style={{ height: '100%' }}
                  onClick={() => setMonth(t.m)}
                  title={`${fmtMonth(t.m)} · ${money(t.toplam)}`}
                >
                  <span className="text-[10px] font-semibold num" style={{ color: 'var(--muted)' }}>
                    {t.toplam > 0 ? Math.round(t.toplam / 1000) + 'b' : ''}
                  </span>
                  <span
                    style={{
                      width: '70%',
                      height: h,
                      borderRadius: 6,
                      background: secili ? 'var(--brand)' : 'var(--surface-3)'
                    }}
                  />
                  <span className="text-[10px] font-semibold capitalize" style={{ color: secili ? 'var(--brand)' : 'var(--muted)' }}>
                    {fmtMonth(t.m).slice(0, 3)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Kategori dağılımı</span>
          <button className="text-[12.5px] font-semibold" style={{ color: 'var(--brand)' }} onClick={onAdd} type="button">
            + Hareket
          </button>
        </div>
        <div className="card card-pad">
          {totals.size === 0 ? (
            <div className="py-3 text-center text-[13.5px]" style={{ color: 'var(--muted)' }}>
              Bu ay için harcama girilmemiş.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {[...totals.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([cid, amt]) => {
                  const cat = data.categories.find((c) => c.id === cid)
                  const plan = Number(cat?.plan || 0)
                  const pct = plan > 0 ? Math.min(100, (amt / plan) * 100) : 0
                  const over = plan > 0 && amt > plan
                  return (
                    <div key={cid}>
                      <div className="flex items-center justify-between text-[13.5px] mb-1">
                        <span className="font-semibold">{cat?.name ?? 'Diğer'}</span>
                        <span className="num font-semibold" style={{ color: over ? 'var(--red)' : 'var(--muted)' }}>
                          {money(amt)}
                          {plan > 0 ? <span style={{ color: 'var(--muted)', fontWeight: 500 }}> / {money(plan)}</span> : null}
                        </span>
                      </div>
                      <div className="bar">
                        <i style={{ width: `${pct}%`, background: over ? 'var(--red)' : 'var(--brand)' }} />
                      </div>
                    </div>
                  )
                })}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Yaklaşan</span>
          <button className="text-[12.5px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--brand)' }} onClick={() => setBillOpen(true)} type="button">
            + Fatura
          </button>
        </div>
        <div className="card">
          {upcoming.length === 0 ? (
            <EmptyState icon={<Receipt size={18} />} title="Ödeme yok" text="Fatura ekleyerek takip et." />
          ) : (
            upcoming.map((u) => (
              <div className="row" key={`${u.kind}-${u.id}`}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                  <Wallet size={15} />
                </div>
                <div className="row-main">
                  <div className="row-title text-[14px]">{u.title}</div>
                  <div className="row-sub">{u.date ? fmtDate(u.date) : 'Tarihsiz'}</div>
                </div>
                <div className="num font-semibold text-[14px]">{money(u.amount)}</div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Son hareketler</span>
        </div>
        <div className="card">
          {txs.length === 0 ? (
            <EmptyState icon={<Wallet size={18} />} title="Hareket yok" text="Gelir/gider ekleyerek bütçeyi takip et." />
          ) : (
            txs.map((t) => (
              <div className="row" key={t.id}>
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-none num text-[12px] font-bold"
                  style={{
                    background: t.type === 'income' ? 'var(--green-soft)' : 'var(--surface-2)',
                    color: t.type === 'income' ? 'var(--green)' : 'var(--muted)'
                  }}
                >
                  {t.type === 'income' ? '+' : '−'}
                </div>
                <div className="row-main">
                  <div className="row-title text-[14px]">{t.note || catName(t.category_id)}</div>
                  <div className="row-sub">
                    {fmtDate(t.date)} · {catName(t.category_id)}
                  </div>
                </div>
                <div className="text-right flex-none">
                  <div className="num font-semibold text-[14px]" style={{ color: t.type === 'income' ? 'var(--green)' : 'var(--text)' }}>
                    {t.type === 'income' ? '+' : '−'}
                    {money(t.amount)}
                  </div>
                </div>
                <button
                  className="tap text-[var(--muted)] -mr-1"
                  aria-label="Sil"
                  onClick={async () => {
                    if (await confirmAction('Bu hareket silinsin mi?')) await removeTransaction(t.id)
                  }}
                  type="button"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <div className="h-6" />
      {billOpen && <BillSheet onClose={() => setBillOpen(false)} />}
    </div>
  )
}
