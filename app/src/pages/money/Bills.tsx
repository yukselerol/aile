import { useMemo, useState } from 'react'
import { Plus, Receipt, Check, RotateCcw } from 'lucide-react'
import { useStore } from '../../lib/store'
import { dueLabel, fmtDate, fromISO, money, toISO } from '../../lib/format'
import { EmptyState } from '../../components/ui'
import { BillSheet } from '../../components/forms'

function nextOccurrence(iso: string, recurring: 'monthly' | 'yearly', anchor?: number | null): string {
  const d = fromISO(iso)
  const day = anchor || d.getDate()
  const y = recurring === 'yearly' ? d.getFullYear() + 1 : d.getFullYear()
  const m = recurring === 'yearly' ? d.getMonth() : d.getMonth() + 1
  const last = new Date(y, m + 1, 0).getDate()
  return toISO(new Date(y, m, Math.min(day, last)))
}

export default function Bills() {
  const bills = useStore((s) => s.data.bills)
  const payBill = useStore((s) => s.payBill)
  const addBill = useStore((s) => s.addBill)
  const unpayBill = useStore((s) => s.unpayBill)
  const removeBill = useStore((s) => s.removeBill)
  const toast = useStore((s) => s.toast)

  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)

  const unpaid = useMemo(
    () => bills.filter((b) => !b.paid).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [bills]
  )
  const paid = useMemo(
    () => bills.filter((b) => b.paid).sort((a, b) => b.due_date.localeCompare(a.due_date)).slice(0, 12),
    [bills]
  )
  const total = unpaid.reduce((s, b) => s + Number(b.amount), 0)

  async function pay(id: string) {
    const b = bills.find((x) => x.id === id)
    if (!b) return
    await payBill(id)
    if (b.recurring !== 'none') {
      await addBill({ name: b.name, amount: b.amount, due_date: nextOccurrence(b.due_date, b.recurring, b.anchor_day), recurring: b.recurring })
      toast('Ödendi · gelecek ay için yeni kayıt oluşturuldu')
    } else {
      toast('Ödendi olarak işaretlendi')
    }
  }

  return (
    <div>
      {unpaid.length > 0 && (
        <div className="card card-pad mb-3">
          <div className="stat-label">Ödenecek toplam</div>
          <div className="text-[26px] font-bold num tracking-tight">{money(total)}</div>
          <div className="text-[12px] mt-0.5" style={{ color: 'var(--muted)' }}>
            {unpaid.length} fatura
          </div>
        </div>
      )}

      <div className="section-head">
        <span className="section-title">Ödenecekler</span>
        <button className="text-[12.5px] font-semibold" style={{ color: 'var(--brand)' }} onClick={() => setOpen(true)} type="button">
          + Fatura
        </button>
      </div>
      <div className="card">
        {unpaid.length === 0 ? (
          <EmptyState icon={<Receipt size={20} />} title="Ödenecek fatura yok" text="Elektrik, su, internet, aidat... ekleyerek takip et." />
        ) : (
          unpaid.map((b) => {
            const dl = dueLabel(b.due_date)
            return (
              <div className="row" key={b.id}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                  <Receipt size={16} />
                </div>
                <button className="row-main text-left" onClick={() => setEditId(b.id)} type="button">
                  <div className="row-title">{b.name}</div>
                  <div className="row-sub">
                    {fmtDate(b.due_date)} · {b.recurring === 'monthly' ? 'her ay' : b.recurring === 'yearly' ? 'yılda bir' : 'tek seferlik'}
                  </div>
                </button>
                <div className="text-right flex-none">
                  <div className="num font-semibold text-[14.5px]">{money(b.amount)}</div>
                  <span className={`badge ${dl.tone === 'red' ? 'badge-red' : dl.tone === 'amber' ? 'badge-amber' : ''}`}>{dl.text}</span>
                </div>
                <button className="icon-btn flex-none" style={{ width: 36, height: 36, background: 'var(--green-soft)', borderColor: 'transparent', color: 'var(--green)' }} onClick={() => void pay(b.id)} aria-label="Ödendi" type="button">
                  <Check size={17} />
                </button>
              </div>
            )
          })
        )}
      </div>

      {paid.length > 0 && (
        <section className="section">
          <div className="section-head">
            <span className="section-title">Ödenenler</span>
          </div>
          <div className="card">
            {paid.map((b) => (
              <div className="row" key={b.id} style={{ opacity: 0.75 }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-none" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>
                  <Check size={16} />
                </div>
                <div className="row-main">
                  <div className="row-title">{b.name}</div>
                  <div className="row-sub">{fmtDate(b.due_date)}</div>
                </div>
                <div className="num font-semibold text-[14px]">{money(b.amount)}</div>
                <button
                  className="tap text-[var(--muted)]"
                  aria-label="Geri al"
                  onClick={() => void unpayBill(b.id)}
                  type="button"
                  title="Ödemeyi geri al"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  className="tap text-[var(--muted)]"
                  aria-label="Sil"
                  onClick={() => void removeBill(b.id)}
                  type="button"
                  title="Sil"
                >
                  <Plus size={15} style={{ transform: 'rotate(45deg)' }} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-[12px] leading-relaxed mt-4 px-1" style={{ color: 'var(--muted)' }}>
        Ödendi işaretlediğinde tutar gider olarak bütçeye işlenir. Tekrarlayan faturada gelecek ay için yeni kayıt otomatik açılır.
      </p>

      <div className="h-6" />

      {open && <BillSheet onClose={() => setOpen(false)} />}
      {editId && <BillSheet bill={bills.find((b) => b.id === editId)} onClose={() => setEditId(null)} />}
    </div>
  )
}
