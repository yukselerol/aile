import { useMemo, useState } from 'react'
import { Plus, ChevronRight } from 'lucide-react'
import { useStore } from '../../lib/store'
import { categoryTotals, monthStats } from '../../lib/derive'
import { currentMonthKey, money } from '../../lib/format'
import { CategorySheet, NewCategorySheet } from '../../components/forms'
import { MonthNav } from './Overview'

export default function Budget() {
  const data = useStore((s) => s.data)
  const [month, setMonth] = useState(currentMonthKey())
  const [editCat, setEditCat] = useState<string | null>(null)
  const [newCat, setNewCat] = useState(false)

  const stats = useMemo(() => monthStats(data.transactions, data.categories, month), [data.transactions, data.categories, month])
  const totals = useMemo(() => categoryTotals(data.transactions, month), [data.transactions, month])
  const savingIds = data.categories.filter((c) => c.name === 'Yatırım').map((c) => c.id)
  const savingPlan = data.categories.filter((c) => c.name === 'Yatırım').reduce((s, c) => s + Number(c.plan || 0), 0)
  const savingSpent = savingIds.reduce((s, id) => s + (totals.get(id) ?? 0), 0)
  const expenses = data.categories.filter((c) => c.kind === 'expense' && c.name !== 'Yatırım')
  const incomes = data.categories.filter((c) => c.kind === 'income')
  const planTotal = expenses.reduce((s, c) => s + Number(c.plan || 0), 0)
  const spentTotal = expenses.reduce((s, c) => s + (totals.get(c.id) ?? 0), 0)

  return (
    <div>
      <MonthNav value={month} onChange={setMonth} />

      <div className="card card-pad">
        <div className="flex items-end justify-between">
          <div>
            <div className="stat-label">Planlanan</div>
            <div className="text-[24px] font-bold num tracking-tight">{money(planTotal)}</div>
          </div>
          <div className="text-right">
            <div className="stat-label">Harcanan</div>
            <div className="text-[20px] font-bold num" style={{ color: spentTotal > planTotal ? 'var(--red)' : 'var(--text)' }}>
              {money(spentTotal)}
            </div>
          </div>
        </div>
        <div className="bar mt-3">
          <i style={{ width: `${planTotal > 0 ? Math.min(100, (spentTotal / planTotal) * 100) : 0}%`, background: spentTotal > planTotal ? 'var(--red)' : 'var(--brand)' }} />
        </div>
        <div className="text-[12px] mt-2 font-semibold" style={{ color: spentTotal > planTotal ? 'var(--red)' : 'var(--muted)' }}>
          {spentTotal > planTotal ? `${money(spentTotal - planTotal)} planın üstünde` : `${money(planTotal - spentTotal)} kaldı`}
        </div>
      </div>

      <div className="card card-pad mt-2.5">
        {savingPlan === 0 && savingSpent === 0 ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="stat-label">Yatırım / birikim</div>
              <div className="text-[12.5px] mt-1" style={{ color: 'var(--muted)' }}>
                Aylık pay ayırmak için bir kalem ekle.
              </div>
            </div>
            <button className="btn btn-sm" type="button" onClick={() => setNewCat(true)}>
              <Plus size={14} /> Kalem
            </button>
          </div>
        ) : (
        <>
        <div className="flex items-center justify-between">
          <div>
            <div className="stat-label">Yatırım / birikim</div>
            <div className="text-[19px] font-bold num tracking-tight">{money(savingSpent)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11.5px] font-semibold" style={{ color: 'var(--muted)' }}>
              plan {money(savingPlan)}
            </div>
            <div className="text-[11.5px] font-semibold" style={{ color: savingSpent < savingPlan ? 'var(--amber)' : 'var(--green)' }}>
              {savingSpent < savingPlan ? `${money(savingPlan - savingSpent)} eksik` : 'plan tamam'}
            </div>
          </div>
        </div>
        <div className="bar mt-2.5">
          <i style={{ width: `${savingPlan > 0 ? Math.min(100, (savingSpent / savingPlan) * 100) : 0}%`, background: 'var(--green)' }} />
        </div>
        </>
        )}
      </div>

      <div className="section-head mt-4">
        <span className="section-title">Gider kalemleri</span>
        <button className="text-[12.5px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--brand)' }} onClick={() => setNewCat(true)} type="button">
          <Plus size={13} /> Kalem
        </button>
      </div>

      <div className="card">
        {expenses.length === 0 ? (
          <div className="empty">Kategori yok. “+ Kalem” ile ekle.</div>
        ) : (
          expenses.map((c) => {
            const spent = totals.get(c.id) ?? 0
            const plan = Number(c.plan || 0)
            const pct = plan > 0 ? Math.min(100, (spent / plan) * 100) : 0
            const over = plan > 0 && spent > plan
            return (
              <button key={c.id} className="row w-full text-left" onClick={() => setEditCat(c.id)} type="button">
                <div className="row-main">
                  <div className="flex items-center justify-between">
                    <span className="row-title">{c.name}</span>
                    <span className="num text-[13px] font-semibold" style={{ color: over ? 'var(--red)' : 'var(--muted)' }}>
                      {money(spent)}
                      <span style={{ color: 'var(--muted)', fontWeight: 500 }}> / {money(plan)}</span>
                    </span>
                  </div>
                  <div className="bar mt-2">
                    <i style={{ width: `${pct}%`, background: over ? 'var(--red)' : 'var(--brand)' }} />
                  </div>
                </div>
                <ChevronRight size={16} style={{ color: 'var(--muted)', flex: 'none' }} />
              </button>
            )
          })
        )}
      </div>

      <div className="section-head mt-4">
        <span className="section-title">Gelir</span>
      </div>
      <div className="card card-pad">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold">Planlanan gelir</span>
          <span className="num font-semibold">{money(incomes.reduce((s, c) => s + Number(c.plan || 0), 0))}</span>
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-[14px] font-semibold">Bu ay giren</span>
          <span className="num font-semibold" style={{ color: 'var(--green)' }}>
            {money(stats.income)}
          </span>
        </div>
      </div>

      <p className="text-[12px] leading-relaxed mt-4 px-1" style={{ color: 'var(--muted)' }}>
        Planlar her ay için geçerlidir. Kategoriye dokunarak aylık tutarı değiştirebilirsin.
      </p>

      <div className="h-6" />

      {editCat && <CategorySheet categoryId={editCat} onClose={() => setEditCat(null)} />}
      {newCat && <NewCategorySheet onClose={() => setNewCat(false)} />}
    </div>
  )
}
