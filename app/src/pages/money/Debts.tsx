import { useMemo, useState } from 'react'
import { Plus, HandCoins, CheckCircle2 } from 'lucide-react'
import { useStore } from '../../lib/store'
import { dueLabel, fmtDate, money } from '../../lib/format'
import { EmptyState, Segmented } from '../../components/ui'
import { DebtSheet } from '../../components/forms'

export default function Debts() {
  const debts = useStore((s) => s.data.debts)
  const settleDebt = useStore((s) => s.settleDebt)
  const [dir, setDir] = useState<'receivable' | 'payable'>('receivable')
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)

  const receivable = debts.filter((d) => d.direction === 'receivable' && !d.paid).reduce((s, d) => s + Number(d.amount), 0)
  const payable = debts.filter((d) => d.direction === 'payable' && !d.paid).reduce((s, d) => s + Number(d.amount), 0)

  const list = useMemo(
    () => debts.filter((d) => d.direction === dir).sort((a, b) => Number(a.paid) - Number(b.paid) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')),
    [debts, dir]
  )

  return (
    <div>
      <div className="stat-grid mb-3">
        <div className="stat">
          <div className="stat-label">Alacağım</div>
          <div className="stat-value num" style={{ color: 'var(--green)' }}>
            {money(receivable)}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Vereceğim</div>
          <div className="stat-value num" style={{ color: 'var(--red)' }}>
            {money(payable)}
          </div>
        </div>
      </div>

      <Segmented<'receivable' | 'payable'>
        value={dir}
        onChange={setDir}
        options={[
          { value: 'receivable', label: 'Alacaklarım' },
          { value: 'payable', label: 'Vereceklerim' }
        ]}
      />

      <div className="card mt-3">
        {list.length === 0 ? (
          <EmptyState
            icon={<HandCoins size={20} />}
            title={dir === 'receivable' ? 'Alacak kaydı yok' : 'Verecek kaydı yok'}
            text="Birine verdiğin veya borç aldığın parayı buraya ekle; kimin ne kadar kaldığını unutma."
          />
        ) : (
          list.map((d) => {
            const dl = dueLabel(d.due_date)
            return (
              <div className="row" key={d.id} style={{ opacity: d.paid ? 0.55 : 1 }}>
                <button className="check check-round" data-on={d.paid} onClick={() => void settleDebt(d.id)} aria-label="Ödendi" type="button">
                  <CheckCircle2 size={14} strokeWidth={3} />
                </button>
                <button className="row-main text-left" onClick={() => setEditId(d.id)} type="button">
                  <div className="row-title" style={{ textDecoration: d.paid ? 'line-through' : 'none' }}>
                    {d.person}
                  </div>
                  <div className="row-sub">
                    {d.due_date ? fmtDate(d.due_date) : 'Tarihsiz'}
                    {d.note ? ` · ${d.note}` : ''}
                  </div>
                </button>
                <div className="text-right flex-none">
                  <div className="num font-semibold text-[14.5px]" style={{ color: dir === 'receivable' ? 'var(--green)' : 'var(--red)' }}>
                    {money(d.amount)}
                  </div>
                  {!d.paid && d.due_date && dl.tone !== 'muted' ? (
                    <span className={`badge ${dl.tone === 'red' ? 'badge-red' : 'badge-amber'}`}>{dl.text}</span>
                  ) : null}
                </div>
              </div>
            )
          })
        )}
      </div>

      <button className="btn btn-soft btn-block mt-4" onClick={() => setOpen(true)} type="button">
        <Plus size={16} /> {dir === 'receivable' ? 'Alacak ekle' : 'Verecek ekle'}
      </button>

      <p className="text-[12px] leading-relaxed mt-4 px-1" style={{ color: 'var(--muted)' }}>
        İşaretlediğinde tutar bütçeye gelir/gider olarak işlenir. Kayıt silinmez, geçmiş olarak kalır.
      </p>

      <div className="h-6" />

      {open && <DebtSheet direction={dir} onClose={() => setOpen(false)} />}
      {editId && <DebtSheet debt={debts.find((d) => d.id === editId)} onClose={() => setEditId(null)} />}
    </div>
  )
}
