import { useMemo, useState } from 'react'
import { Plus, ShoppingBasket, CheckCircle2, SlidersHorizontal, Link2, Tag, X, Trash2, Check } from 'lucide-react'
import { useStore } from '../lib/store'
import type { ShoppingItem } from '../lib/types'
import { EmptyState, Sheet } from '../components/ui'
import { ItemSheet } from '../components/forms'

const LAST_CAT = 'aile.shopcat'

export default function ShoppingPage() {
  const items = useStore((s) => s.data.items)
  const shopCats = useStore((s) => s.data.shopCats)
  const addShopCat = useStore((s) => s.addShopCat)
  const patchShopCat = useStore((s) => s.patchShopCat)
  const removeShopCat = useStore((s) => s.removeShopCat)
  const addItem = useStore((s) => s.addItem)
  const completeItem = useStore((s) => s.completeItem)

  const [text, setText] = useState('')
  const [cat, setCat] = useState(() => localStorage.getItem(LAST_CAT) || 'Diğer')
  const [picker, setPicker] = useState(false)
  const [manage, setManage] = useState(false)
  const [customCat, setCustomCat] = useState('')
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameVal, setRenameVal] = useState('')
  const catNames = shopCats.map((c) => c.name)
  const [edit, setEdit] = useState<ShoppingItem | null>(null)
  const [detail, setDetail] = useState(false)

  const groups = useMemo(() => {
    const present = [...new Set(items.map((i) => i.category))]
    const ordered = [
      ...catNames.filter((c) => present.includes(c)),
      ...present.filter((c) => !catNames.includes(c))
    ]
    return ordered
      .map((c) => ({ category: c, list: items.filter((i) => i.category === c) }))
      .filter((g) => g.list.length > 0)
  }, [items, shopCats])

  function chooseCategory(c: string) {
    setCat(c)
    localStorage.setItem(LAST_CAT, c)
    setPicker(false)
  }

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
            {items.length} ürün · {shopCats.length} kategori
          </div>
        </div>
        <div className="flex gap-2">
          <button className="icon-btn" onClick={() => setManage(true)} aria-label="Kategorileri düzenle">
            <Tag size={18} />
          </button>
          <button className="icon-btn" onClick={() => setDetail(true)} aria-label="Detaylı ekle">
            <SlidersHorizontal size={18} />
          </button>
        </div>
      </header>

      <div className="card card-pad">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Örn. süt, oyuncak, kitap..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') void quickAdd()
            }}
            enterKeyHint="done"
          />
          <button className="btn btn-primary px-4" onClick={() => void quickAdd()} disabled={!text.trim()} type="button" aria-label="Ekle">
            <Plus size={20} />
          </button>
        </div>
        <button className="btn btn-soft btn-sm mt-2" onClick={() => setPicker(true)} type="button">
          <Tag size={14} /> {cat}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card mt-3">
          <EmptyState
            icon={<ShoppingBasket size={20} />}
            title="Liste boş"
            text="Yukarıdan yazarak ekle. Kategori seç, istersen ürün linki ve adet ekle. Ailedeki herkes aynı listeyi görür."
          />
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
                  <button className="check check-round" data-on={false} onClick={() => void completeItem(i.id)} type="button" aria-label="Alındı, listeden çıkar">
                    <CheckCircle2 size={14} strokeWidth={3} />
                  </button>
                  <button className="row-main text-left" onClick={() => setEdit(i)} type="button">
                    <div className="row-title">{i.name}</div>
                    <div className="row-sub">
                      {i.qty ? `${i.qty}` : ''}
                      {i.qty && (i.note || i.link || i.price) ? ' · ' : ''}
                      {i.note || (i.price ? `${Number(i.price).toLocaleString('tr-TR')} ₺` : i.link ? 'Ürün linki' : '')}
                    </div>
                  </button>
                  {i.link ? (
                    <a
                      className="tap"
                      href={i.link}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label="Ürün linkini aç"
                      style={{ color: 'var(--brand)' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Link2 size={17} />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <p className="text-[12px] leading-relaxed mt-4 px-1" style={{ color: 'var(--muted)' }}>
        Ürünü aldığında soldaki yuvarlağa dokun: listeden düşer. Yanlış dokunduysan alttaki “Geri al” ile geri gelir.
      </p>

      <div className="h-6" />

      {edit && <ItemSheet item={edit} onClose={() => setEdit(null)} />}
      {detail && <ItemSheet onClose={() => setDetail(false)} />}

      {manage && (
        <Sheet title="Kategoriler" onClose={() => setManage(false)}>
          <div className="flex flex-col gap-1.5">
            {shopCats.length === 0 ? (
              <div className="text-[13px] py-3 text-center" style={{ color: 'var(--muted)' }}>
                Kategori yok, aşağıdan ekle.
              </div>
            ) : null}
            {shopCats.map((c) => (
              <div key={c.id} className="flex items-center gap-2" style={{ borderBottom: '1px solid var(--line)', minHeight: 46 }}>
                {renameId === c.id ? (
                  <>
                    <input
                      className="input flex-1"
                      value={renameVal}
                      autoFocus
                      onChange={(e) => setRenameVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          void patchShopCat(c.id, renameVal)
                          setRenameId(null)
                        }
                      }}
                    />
                    <button
                      className="btn btn-sm btn-primary"
                      type="button"
                      onClick={() => {
                        void patchShopCat(c.id, renameVal)
                        setRenameId(null)
                      }}
                    >
                      <Check size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="flex-1 text-left text-[14.5px] font-medium"
                      style={{ padding: '10px 0' }}
                      type="button"
                      onClick={() => {
                        setRenameId(c.id)
                        setRenameVal(c.name)
                      }}
                    >
                      {c.name}
                    </button>
                    <button
                      className="tap text-[var(--muted)]"
                      type="button"
                      aria-label="Kategoriyi sil"
                      onClick={() => void removeShopCat(c.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="divider my-4" style={{ marginLeft: 0, marginRight: 0 }} />

          <div className="label mb-1.5">Yeni kategori</div>
          <div className="flex gap-2">
            <input
              className="input flex-1"
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
              placeholder="Örn. Hobi"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customCat.trim()) {
                  void addShopCat(customCat)
                  setCustomCat('')
                }
              }}
            />
            <button
              className="btn btn-primary px-4"
              type="button"
              disabled={!customCat.trim()}
              onClick={() => {
                void addShopCat(customCat)
                setCustomCat('')
              }}
            >
              <Plus size={16} />
            </button>
          </div>
          <p className="text-[12px] leading-relaxed mt-3" style={{ color: 'var(--muted)' }}>
            Bir kategoriyi silersen listedeki ürünler durur, yalnız kategori seçeneklerden düşer. Adına dokunarak yeniden adlandırabilirsin.
          </p>
        </Sheet>
      )}

      {picker && (
        <Sheet title="Kategori" onClose={() => setPicker(false)}>
          <div className="flex flex-wrap gap-2">
            {catNames.map((c) => (
              <button key={c} type="button" className="chip" data-on={cat === c} onClick={() => chooseCategory(c)}>
                {c}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <div className="label mb-1.5">Kendi kategorin</div>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={customCat}
                onChange={(e) => setCustomCat(e.target.value)}
                placeholder="Örn. Hobi"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customCat.trim()) chooseCategory(customCat.trim())
                }}
              />
              <button
                className="btn btn-primary px-4"
                type="button"
                disabled={!customCat.trim()}
                onClick={() => chooseCategory(customCat.trim())}
              >
                <X size={16} className="rotate-45" />
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  )
}
