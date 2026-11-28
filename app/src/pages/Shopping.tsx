import { useMemo, useState } from 'react'
import { Plus, ShoppingCart, CheckCircle2, Trash2, SlidersHorizontal } from 'lucide-react'
import { useStore } from '../lib/store'
import { SHOP_CATEGORIES, type ShoppingItem } from '../lib/types'
import { CheckBox, EmptyState, confirmAction } from '../components/ui'
import { ItemSheet } from '../components/forms'

export default function ShoppingPage() {
  const items = useStore((s) => s.data.items)
  const addItem = useStore((s) => s.addItem)
  const toggleItem = useStore((s) => s.toggleItem)
  const clearChecked = useStore((s) => s.clearChecked)

  const [text, setText] = useState('')
  const [cat, setCat] = useState('Diğer')
  const [edit, setEdit] = useState<ShoppingItem | null>(null)
  const [detail, setDetail] = useState(false)

  const open = items.filter((i) => !i.checked)
  const done = items.filter((i) => i.checked)
  const total = items.length

  const groups = useMemo(() => {
    const order = SHOP_CATEGORIES.filter((c) => open.some((i) => i.category === c))
    const extra = [...new Set(open.map((i) => i.category))].filter((c) => !SHOP_CATEGORIES.includes(c))
    return [...order, ...extra].map((c) => ({ category: c, list: open.filter((i) => i.category === c) })).filter((g) => g.list.length > 0)
  }, [open])

  async function quickAdd() {
    const v = text.trim()
    if (!v) return
    await addItem({ name: v, category: cat })
    setText('')
  }

  return (
    <div className="container safe-top">
      <header className="page-head">
        <div>
          <h1 className="page-title">Alışveriş</h1>
          <div className="page-sub">
            {open.length} alınacak · {done.length} sepette
          </div>
        </div>
        <button className="icon-btn" onClick={() => setDetail(true)} aria-label="Detaylı ekle">
          <SlidersHorizontal size={18} />
        </button>
      </header>

      <div className="card card-pad">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Örn. süt, ekmek, deterjan..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') void quickAdd()
            }}
            enterKeyHint="done"
          />
          <button className="btn btn-primary px-4" onClick={() => void quickAdd()} disabled={!text.trim()} type="button" aria-label="Ekle">
            <Plus size={20} />
          </button>
        </div>
        <div className="chips chips-scroll mt-2.5">
          {SHOP_CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip chip-sm" data-on={cat === c} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {total > 0 && (
        <div className="flex items-center gap-3 mt-3 px-1">
          <div className="bar flex-1">
            <i style={{ width: `${total ? (done.length / total) * 100 : 0}%`, background: 'var(--green)' }} />
          </div>
          <span className="text-[12px] font-semibold num" style={{ color: 'var(--muted)' }}>
            {done.length}/{total}
          </span>
        </div>
      )}

      {open.length === 0 && done.length === 0 ? (
        <div className="card mt-3">
          <EmptyState icon={<ShoppingCart size={20} />} title="Liste boş" text="Yukarıdan yazarak ekle. Ailedeki herkes aynı listeyi görür." />
        </div>
      ) : (
        groups.map((g) => (
          <section className="section" key={g.category}>
            <div className="section-head">
              <span className="section-title">{g.category}</span>
              <span className="text-[12px] font-semibold num" style={{ color: 'var(--muted)' }}>
                {g.list.length}
              </span>
            </div>
            <div className="card">
              {g.list.map((i) => (
                <div className="row" key={i.id}>
                  <button className="check check-round" data-on={i.checked} onClick={() => void toggleItem(i.id)} type="button" aria-label="Alındı işaretle">
                    <CheckCircle2 size={14} strokeWidth={3} />
                  </button>
                  <button className="row-main text-left" onClick={() => setEdit(i)} type="button">
                    <div className="row-title">{i.name}</div>
                    <div className="row-sub">
                      {i.qty ? `${i.qty}${i.note ? ' · ' : ''}` : ''}
                      {i.note || ''}
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      {done.length > 0 && (
        <section className="section">
          <div className="section-head">
            <span className="section-title">Sepette</span>
            <button
              className="text-[12.5px] font-semibold inline-flex items-center gap-1"
              style={{ color: 'var(--red)' }}
              onClick={async () => {
                if (await confirmAction(`${done.length} alınan ürün listeden temizlensin mi?`, { ok: 'Temizle' })) await clearChecked()
              }}
              type="button"
            >
              <Trash2 size={13} /> Temizle
            </button>
          </div>
          <div className="card">
            {done.map((i) => (
              <div className="row" key={i.id} style={{ opacity: 0.6 }}>
                <CheckBox on round />
                <button className="row-main text-left" onClick={() => void toggleItem(i.id)} type="button">
                  <div className="row-title" style={{ textDecoration: 'line-through' }}>
                    {i.name}
                  </div>
                  <div className="row-sub">{i.qty || i.category}</div>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="h-6" />
      {edit && <ItemSheet item={edit} onClose={() => setEdit(null)} />}
      {detail && <ItemSheet onClose={() => setDetail(false)} />}
    </div>
  )
}
