import { useState } from 'react'
import { CreditCard, Plus } from 'lucide-react'
import { useStore } from '../../lib/store'
import { money } from '../../lib/format'
import { nextDayOfMonth } from '../../lib/derive'
import { EmptyState } from '../../components/ui'
import { AccountSheet } from '../../components/forms'
import { fmtDate } from '../../lib/format'

export default function Cards() {
  const accounts = useStore((s) => s.data.accounts)
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)

  const credits = accounts.filter((a) => a.kind === 'credit')
  const others = accounts.filter((a) => a.kind !== 'credit')
  const totalDebt = credits.reduce((s, a) => s + Number(a.debt || 0), 0)
  const totalLimit = credits.reduce((s, a) => s + Number(a.credit_limit || 0), 0)
  const usage = totalLimit > 0 ? Math.min(100, (totalDebt / totalLimit) * 100) : 0

  return (
    <div>
      {credits.length > 0 && (
        <div className="card card-pad mb-3">
          <div className="flex items-end justify-between">
            <div>
              <div className="stat-label">Toplam kart borcu</div>
              <div className="text-[26px] font-bold num tracking-tight">{money(totalDebt)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11.5px] font-semibold" style={{ color: 'var(--muted)' }}>
                limit {money(totalLimit)}
              </div>
              <div className="text-[11.5px] font-semibold" style={{ color: usage > 70 ? 'var(--red)' : 'var(--muted)' }}>
                %{usage.toFixed(0)} dolu
              </div>
            </div>
          </div>
          <div className="bar mt-3">
            <i style={{ width: `${usage}%`, background: usage > 70 ? 'var(--red)' : 'var(--brand)' }} />
          </div>
        </div>
      )}

      {credits.length === 0 && others.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CreditCard size={20} />}
            title="Kart yok"
            text="Kredi kartı ekle: limit, güncel borç, ekstre ve son ödeme günü tek yerde takip edilsin."
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        {credits.map((a) => {
          const limit = Number(a.credit_limit || 0)
          const debt = Number(a.debt || 0)
          const pct = limit > 0 ? Math.min(100, (debt / limit) * 100) : 0
          const due = a.due_day ? nextDayOfMonth(a.due_day) : null
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setEditId(a.id)}
              className="text-left rounded-2xl p-4 relative overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${a.color || '#0f766e'} 0%, color-mix(in srgb, ${a.color || '#0f766e'} 72%, #000) 100%)`,
                color: '#fff',
                boxShadow: '0 12px 26px -14px rgba(0,0,0,.5)'
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[13px] font-semibold opacity-90">{a.bank || 'Kredi kartı'}</div>
                  <div className="text-[17px] font-bold tracking-tight">{a.name}</div>
                </div>
                <div className="text-[13px] font-semibold opacity-90 num">{a.last4 ? `•••• ${a.last4}` : ''}</div>
              </div>
              <div className="mt-5 flex items-end justify-between">
                <div>
                  <div className="text-[10.5px] uppercase tracking-wider opacity-80 font-bold">Güncel borç</div>
                  <div className="text-[22px] font-bold num">{money(debt)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10.5px] uppercase tracking-wider opacity-80 font-bold">Limit</div>
                  <div className="text-[14px] font-semibold num">{money(limit)}</div>
                </div>
              </div>
              <div className="h-1.5 rounded-full mt-3" style={{ background: 'rgba(255,255,255,.25)' }}>
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'rgba(255,255,255,.9)' }} />
              </div>
              <div className="flex items-center justify-between mt-2 text-[11.5px] font-semibold opacity-90">
                <span>{due ? `Son ödeme ${fmtDate(due)}` : 'Son ödeme günü girilmedi'}</span>
                {a.statement_amount ? <span>Ekstre {money(a.statement_amount)}</span> : null}
              </div>
            </button>
          )
        })}
      </div>

      {others.length > 0 && (
        <section className="section">
          <div className="section-head">
            <span className="section-title">Diğer hesaplar</span>
          </div>
          <div className="card">
            {others.map((a) => (
              <button key={a.id} className="row w-full text-left" onClick={() => setEditId(a.id)} type="button">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-none" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                  <CreditCard size={16} />
                </div>
                <div className="row-main">
                  <div className="row-title">{a.name}</div>
                  <div className="row-sub">{a.kind === 'debit' ? 'Banka kartı' : 'Nakit'}{a.last4 ? ` · •••• ${a.last4}` : ''}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <button className="btn btn-soft btn-block mt-4" onClick={() => setOpen(true)} type="button">
        <Plus size={16} /> Kart / hesap ekle
      </button>

      <div className="h-6" />

      {open && <AccountSheet onClose={() => setOpen(false)} />}
      {editId && <AccountSheet account={accounts.find((a) => a.id === editId)} onClose={() => setEditId(null)} />}
    </div>
  )
}
