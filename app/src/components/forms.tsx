import { useState } from 'react'
import { Lock, Trash2, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { MEMBER_COLORS, type Account, type Bill, type Debt, type ShoppingItem, type Todo } from '../lib/types'
import { amountOk, parseAmount, round2, todayISO, toISO } from '../lib/format'
import { Avatar, Field, Sheet, confirmAction } from './ui'

function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className="input" type="date" value={value} onChange={(e) => onChange(e.target.value)} />
}

function AmountField({
  value,
  onChange,
  label = 'Tutar',
  placeholder = '0'
}: {
  value: string
  onChange: (v: string) => void
  label?: string
  placeholder?: string
}) {
  return (
    <Field label={label}>
      <div className="relative">
        <input
          className="input num text-[20px] font-semibold pr-9"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[17px] font-semibold" style={{ color: 'var(--muted)' }}>
          ₺
        </span>
      </div>
    </Field>
  )
}

/* ------------------------------------------------------------------ */
/*  Yapılacak                                                          */
/* ------------------------------------------------------------------ */

export function TodoSheet({ todo, onClose }: { todo?: Todo; onClose: () => void }) {
  const members = useStore((s) => s.data.members)
  const addTodo = useStore((s) => s.addTodo)
  const patchTodo = useStore((s) => s.patchTodo)
  const removeTodo = useStore((s) => s.removeTodo)

  const [title, setTitle] = useState(todo?.title ?? '')
  const [note, setNote] = useState(todo?.note ?? '')
  const [assignee, setAssignee] = useState<string | null>(todo?.assignee ?? null)
  const [due, setDue] = useState<string>(todo?.due ?? '')
  const [isPrivate, setIsPrivate] = useState(!!todo?.is_private)
  const [busy, setBusy] = useState(false)

  const quick = [
    { label: 'Bugün', v: todayISO() },
    { label: 'Yarın', v: toISO(new Date(Date.now() + 86400000)) },
    { label: 'Haftaya', v: toISO(new Date(Date.now() + 7 * 86400000)) }
  ]

  async function save() {
    if (!title.trim()) return
    setBusy(true)
    const who = isPrivate ? null : assignee
    if (todo) {
      await patchTodo(todo.id, { title: title.trim(), note: note.trim() || null, assignee: who, due: due || null, is_private: isPrivate })
    } else {
      await addTodo({ title, note, assignee: who, due: due || null, is_private: isPrivate })
    }
    setBusy(false)
    onClose()
  }

  return (
    <Sheet title={todo ? 'Yapılacak' : 'Yeni yapılacak'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ne yapılacak?">
          <input
            className="input"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn. Elektrik faturasını öde"
            onKeyDown={(e) => e.key === 'Enter' && void save()}
          />
        </Field>

        <Field label="Görünürlük">
          <div className="seg">
            <button type="button" data-on={!isPrivate} onClick={() => setIsPrivate(false)} style={{ flex: 1 }}>
              <Users size={14} className="inline mr-1.5 -mt-0.5" />
              Ortak liste
            </button>
            <button type="button" data-on={isPrivate} onClick={() => setIsPrivate(true)} style={{ flex: 1 }}>
              <Lock size={14} className="inline mr-1.5 -mt-0.5" />
              Sadece ben
            </button>
          </div>
          {isPrivate ? (
            <span className="text-[12px] mt-1" style={{ color: 'var(--muted)' }}>
              Bu iş yalnız sende görünür, aile listesine düşmez.
            </span>
          ) : null}
        </Field>

        {!isPrivate && members.length > 1 && (
          <Field label="Kim yapacak?">
            <div className="chips">
              <button type="button" className="chip" data-on={assignee === null} onClick={() => setAssignee(null)}>
                Herkes
              </button>
              {members.map((m) => (
                <button key={m.id} type="button" className="chip" data-on={assignee === m.id} onClick={() => setAssignee(m.id)}>
                  {m.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </Field>
        )}

        <Field label="Ne zaman?">
          <div className="flex gap-2 mb-2">
            <button type="button" className="chip" data-on={!due} onClick={() => setDue('')}>
              Tarihsiz
            </button>
            {quick.map((q) => (
              <button key={q.label} type="button" className="chip" data-on={due === q.v} onClick={() => setDue(q.v)}>
                {q.label}
              </button>
            ))}
          </div>
          <DateInput value={due} onChange={setDue} />
        </Field>

        <Field label="Not (isteğe bağlı)">
          <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Detay, adres, hatırlatma..." />
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        {todo && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await confirmAction('Bu yapılacak silinsin mi?')) {
                await removeTodo(todo.id)
                onClose()
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={busy || !title.trim()} onClick={() => void save()}>
          {todo ? 'Kaydet' : 'Ekle'}
        </button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Alışveriş                                                          */
/* ------------------------------------------------------------------ */

export function ItemSheet({ item, onClose }: { item?: ShoppingItem; onClose: () => void }) {
  const addItem = useStore((s) => s.addItem)
  const patchItem = useStore((s) => s.patchItem)
  const removeItem = useStore((s) => s.removeItem)
  const shopCats = useStore((s) => s.data.shopCats)

  const [name, setName] = useState(item?.name ?? '')
  const [qty, setQty] = useState(item?.qty ?? '')
  const [category, setCategory] = useState(item?.category ?? 'Diğer')
  const [note, setNote] = useState(item?.note ?? '')
  const [link, setLink] = useState(item?.link ?? '')
  const [price, setPrice] = useState(item?.price ? String(item.price) : '')

  const cleanLink = (() => {
    const v = link.trim()
    if (!v) return null
    return /^https?:\/\//i.test(v) ? v : `https://${v}`
  })()

  async function save() {
    if (!name.trim()) return
    const tutar = parseAmount(price)
    const payload = {
      name: name.trim(),
      qty: qty.trim() || null,
      category: category.trim() || 'Diğer',
      note: note.trim() || null,
      link: cleanLink,
      price: amountOk(tutar) ? round2(tutar) : null
    }
    if (item) await patchItem(item.id, payload)
    else await addItem(payload)
    onClose()
  }

  return (
    <Sheet title={item ? 'Ürün' : 'Yeni ürün'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ürün">
          <input
            className="input"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Süt"
            onKeyDown={(e) => e.key === 'Enter' && void save()}
          />
        </Field>
        <Field label="Miktar (isteğe bağlı)">
          <input className="input" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="2 lt, 1 kg, 3 adet..." />
        </Field>
        <Field label="Kategori">
          <div className="chips mb-2">
            {shopCats.map((c) => (
              <button key={c.id} type="button" className="chip" data-on={category === c.name} onClick={() => setCategory(c.name)}>
                {c.name}
              </button>
            ))}
          </div>
          <input
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori yaz veya seç"
          />
        </Field>
        <AmountField label="Tahmini tutar (isteğe bağlı)" value={price} onChange={setPrice} />
        <Field label="Ürün linki (isteğe bağlı)" hint="Mağaza sayfasını yapıştır; listede bağlantı olarak görünür.">
          <input
            className="input"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://..."
          />
        </Field>
        <Field label="Not (isteğe bağlı)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Marka, boyut, renk..." />
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        {item && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await confirmAction('Bu ürün listeden çıkarılsın mı?')) {
                await removeItem(item.id)
                onClose()
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={!name.trim()} onClick={() => void save()}>
          {item ? 'Kaydet' : 'Ekle'}
        </button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Harcama / gelir                                                    */
/* ------------------------------------------------------------------ */

export function TxSheet({ onClose, type = 'expense' }: { onClose: () => void; type?: 'expense' | 'income' }) {
  const categories = useStore((s) => s.data.categories)
  const accounts = useStore((s) => s.data.accounts)
  const addTransaction = useStore((s) => s.addTransaction)

  const [kind, setKind] = useState<'expense' | 'income'>(type)
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const cats = categories.filter((c) => c.kind === kind)
  const value = parseAmount(amount)

  async function save() {
    if (!amountOk(value)) return
    setBusy(true)
    await addTransaction({
      type: kind,
      amount: value,
      category_id: categoryId ?? cats[0]?.id ?? null,
      account_id: accountId,
      date,
      note
    })
    setBusy(false)
    onClose()
  }

  return (
    <Sheet title="Hareket ekle" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="seg">
          <button type="button" data-on={kind === 'expense'} onClick={() => setKind('expense')} style={{ flex: 1 }}>
            Gider
          </button>
          <button type="button" data-on={kind === 'income'} onClick={() => setKind('income')} style={{ flex: 1 }}>
            Gelir
          </button>
        </div>

        <AmountField value={amount} onChange={setAmount} label="Tutar" />

        <Field label="Kategori">
          <div className="chips">
            {cats.map((c) => (
              <button key={c.id} type="button" className="chip" data-on={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        </Field>

        {accounts.length > 0 && (
          <Field label="Ödeme yöntemi">
            <div className="chips">
              <button type="button" className="chip" data-on={accountId === null} onClick={() => setAccountId(null)}>
                Belirtilmedi
              </button>
              {accounts.map((a) => (
                <button key={a.id} type="button" className="chip" data-on={accountId === a.id} onClick={() => setAccountId(a.id)}>
                  {a.name}
                  {a.last4 ? ` •${a.last4}` : ''}
                </button>
              ))}
            </div>
          </Field>
        )}

        <Field label="Tarih">
          <DateInput value={date} onChange={setDate} />
        </Field>

        <Field label="Not (isteğe bağlı)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Örn. Haftalık market" />
        </Field>
      </div>

      <button className="btn btn-primary btn-block mt-5" disabled={busy || !amountOk(value)} onClick={() => void save()} type="button">
        Kaydet
      </button>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Fatura                                                             */
/* ------------------------------------------------------------------ */

export function BillSheet({ bill, onClose }: { bill?: Bill; onClose: () => void }) {
  const addBill = useStore((s) => s.addBill)
  const patchBill = useStore((s) => s.patchBill)
  const removeBill = useStore((s) => s.removeBill)

  const [name, setName] = useState(bill?.name ?? '')
  const [amount, setAmount] = useState(bill ? String(bill.amount) : '')
  const [due, setDue] = useState(bill?.due_date ?? todayISO())
  const [recurring, setRecurring] = useState<Bill['recurring']>(bill?.recurring ?? 'monthly')

  async function save() {
    const v = parseAmount(amount)
    if (!name.trim() || !amountOk(v)) return
    if (bill) await patchBill(bill.id, { name: name.trim(), amount: v, due_date: due, recurring })
    else await addBill({ name, amount: v, due_date: due, recurring })
    onClose()
  }

  return (
    <Sheet title={bill ? 'Fatura' : 'Yeni fatura'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Fatura adı">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Elektrik, su, internet..." />
        </Field>
        <AmountField value={amount} onChange={setAmount} />
        <Field label="Son ödeme tarihi">
          <DateInput value={due} onChange={setDue} />
        </Field>
        <Field label="Tekrar">
          <div className="chips">
            {[
              { v: 'monthly', l: 'Her ay' },
              { v: 'yearly', l: 'Yılda bir' },
              { v: 'none', l: 'Tek seferlik' }
            ].map((o) => (
              <button key={o.v} type="button" className="chip" data-on={recurring === o.v} onClick={() => setRecurring(o.v as Bill['recurring'])}>
                {o.l}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        {bill && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await confirmAction('Bu fatura silinsin mi?')) {
                await removeBill(bill.id)
                onClose()
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={!name.trim() || !amountOk(parseAmount(amount))} onClick={() => void save()}>
          {bill ? 'Kaydet' : 'Ekle'}
        </button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Alacak / verecek                                                   */
/* ------------------------------------------------------------------ */

export function DebtSheet({ debt, direction, onClose }: { debt?: Debt; direction?: Debt['direction']; onClose: () => void }) {
  const addDebt = useStore((s) => s.addDebt)
  const patchDebt = useStore((s) => s.patchDebt)
  const removeDebt = useStore((s) => s.removeDebt)

  const [dir, setDir] = useState<Debt['direction']>(debt?.direction ?? direction ?? 'payable')
  const [person, setPerson] = useState(debt?.person ?? '')
  const [amount, setAmount] = useState(debt ? String(debt.amount) : '')
  const [due, setDue] = useState(debt?.due_date ?? '')
  const [note, setNote] = useState(debt?.note ?? '')

  async function save() {
    const v = parseAmount(amount)
    if (!person.trim() || !amountOk(v)) return
    if (debt) await patchDebt(debt.id, { person: person.trim(), amount: v, due_date: due || null, note: note.trim() || null, direction: dir })
    else await addDebt({ direction: dir, person, amount: v, due_date: due || null, note })
    onClose()
  }

  return (
    <Sheet title={debt ? 'Kayıt' : 'Yeni kayıt'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="seg">
          <button type="button" data-on={dir === 'receivable'} onClick={() => setDir('receivable')} style={{ flex: 1 }}>
            Alacağım
          </button>
          <button type="button" data-on={dir === 'payable'} onClick={() => setDir('payable')} style={{ flex: 1 }}>
            Vereceğim
          </button>
        </div>
        <Field label="Kim?">
          <input className="input" autoFocus value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Kişi veya kurum" />
        </Field>
        <AmountField value={amount} onChange={setAmount} />
        <Field label="Vade (isteğe bağlı)">
          <DateInput value={due} onChange={setDue} />
        </Field>
        <Field label="Not (isteğe bağlı)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ne için?" />
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        {debt && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await confirmAction('Bu kayıt silinsin mi?')) {
                await removeDebt(debt.id)
                onClose()
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={!person.trim() || !amountOk(parseAmount(amount))} onClick={() => void save()}>
          {debt ? 'Kaydet' : 'Ekle'}
        </button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Kart / hesap                                                       */
/* ------------------------------------------------------------------ */

const PALETTE = MEMBER_COLORS

export function AccountSheet({ account, onClose }: { account?: Account; onClose: () => void }) {
  const addAccount = useStore((s) => s.addAccount)
  const patchAccount = useStore((s) => s.patchAccount)
  const removeAccount = useStore((s) => s.removeAccount)

  const [name, setName] = useState(account?.name ?? '')
  const [kind, setKind] = useState<Account['kind']>(account?.kind ?? 'credit')
  const [bank, setBank] = useState(account?.bank ?? '')
  const [last4, setLast4] = useState(account?.last4 ?? '')
  const [limit, setLimit] = useState(account?.credit_limit ? String(account.credit_limit) : '')
  const [debt, setDebt] = useState(account ? String(account.debt) : '')
  const [statement, setStatement] = useState(account?.statement_amount ? String(account.statement_amount) : '')
  const [statementDay, setStatementDay] = useState(account?.statement_day ? String(account.statement_day) : '')
  const [dueDay, setDueDay] = useState(account?.due_day ? String(account.due_day) : '')
  const [color, setColor] = useState(account?.color ?? PALETTE[0])

  async function save() {
    if (!name.trim()) return
    const payload: Partial<Account> & { name: string } = {
      name,
      kind,
      bank: bank.trim() || null,
      last4: last4.trim() || null,
      credit_limit: amountOk(parseAmount(limit)) ? round2(parseAmount(limit)) : null,
      debt: round2(parseAmount(debt) || 0),
      statement_amount: amountOk(parseAmount(statement)) ? round2(parseAmount(statement)) : null,
      statement_day: statementDay ? Number(statementDay) : null,
      due_day: dueDay ? Number(dueDay) : null,
      color
    }
    if (account) await patchAccount(account.id, payload)
    else await addAccount(payload)
    onClose()
  }

  return (
    <Sheet title={account ? 'Kart / hesap' : 'Yeni kart / hesap'} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ad">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Ziraat Bonus" />
        </Field>
        <Field label="Tür">
          <div className="chips">
            {[
              { v: 'credit', l: 'Kredi kartı' },
              { v: 'debit', l: 'Banka kartı' },
              { v: 'cash', l: 'Nakit' }
            ].map((o) => (
              <button key={o.v} type="button" className="chip" data-on={kind === o.v} onClick={() => setKind(o.v as Account['kind'])}>
                {o.l}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Banka">
            <input className="input" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Banka" />
          </Field>
          <Field label="Son 4 hane">
            <input className="input num" inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))} placeholder="1234" />
          </Field>
        </div>

        {kind === 'credit' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <AmountField label="Kart limiti" value={limit} onChange={setLimit} />
              <AmountField label="Güncel borç" value={debt} onChange={setDebt} />
            </div>
            <AmountField label="Son ekstre tutarı" value={statement} onChange={setStatement} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Hesap kesim günü">
                <input className="input num" inputMode="numeric" value={statementDay} onChange={(e) => setStatementDay(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="15" />
              </Field>
              <Field label="Son ödeme günü">
                <input className="input num" inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="25" />
              </Field>
            </div>
          </>
        )}

        <Field label="Renk">
          <div className="flex gap-2">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  background: c,
                  border: color === c ? '2px solid var(--text)' : '2px solid transparent'
                }}
                aria-label={`Renk ${c}`}
              />
            ))}
          </div>
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        {account && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await confirmAction('Bu kart/hesap silinsin mi? Hareketler etkilenmez.')) {
                await removeAccount(account.id)
                onClose()
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={!name.trim()} onClick={() => void save()}>
          {account ? 'Kaydet' : 'Ekle'}
        </button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Kategori / bütçe planı                                             */
/* ------------------------------------------------------------------ */

export function CategorySheet({ categoryId, onClose }: { categoryId: string; onClose: () => void }) {
  const category = useStore((s) => s.data.categories.find((c) => c.id === categoryId))
  const patchCategory = useStore((s) => s.patchCategory)
  const removeCategory = useStore((s) => s.removeCategory)

  const [name, setName] = useState(category?.name ?? '')
  const [plan, setPlan] = useState(category?.plan != null ? String(category.plan) : '')

  if (!category) return null

  async function save() {
    const p = parseAmount(plan)
    await patchCategory(category!.id, { name: name.trim() || category!.name, plan: Number.isFinite(p) ? round2(p) : 0 })
    onClose()
  }

  return (
    <Sheet title="Bütçe kalemi" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ad">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <AmountField label="Aylık plan" value={plan} onChange={setPlan} />
        <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          Her ay bu tutarı harcamayı planlıyorsun. Harcamalar bu kaleme bağlandıkça “kalan” otomatik düşer.
        </p>
      </div>
      <div className="flex gap-2 mt-5">
        <button
          type="button"
          className="btn btn-danger"
          onClick={async () => {
            if (await confirmAction('Bu kalem silinsin mi? Harcamalar kalır, kategorisiz görünür.')) {
              await removeCategory(category!.id)
              onClose()
            }
          }}
        >
          <Trash2 size={16} />
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={() => void save()}>
          Kaydet
        </button>
      </div>
    </Sheet>
  )
}

export function NewCategorySheet({ onClose }: { onClose: () => void }) {
  const addCategory = useStore((s) => s.addCategory)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [plan, setPlan] = useState('')

  return (
    <Sheet title="Yeni kalem" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Ad">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Evcil hayvan" />
        </Field>
        <Field label="Tür">
          <div className="chips">
            <button type="button" className="chip" data-on={kind === 'expense'} onClick={() => setKind('expense')}>
              Gider
            </button>
            <button type="button" className="chip" data-on={kind === 'income'} onClick={() => setKind('income')}>
              Gelir
            </button>
          </div>
        </Field>
        {kind === 'expense' && <AmountField label="Aylık plan" value={plan} onChange={setPlan} />}
      </div>
      <button
        type="button"
        className="btn btn-primary btn-block mt-5"
        disabled={!name.trim()}
        onClick={async () => {
          await addCategory({ name, kind, plan: kind === 'expense' && Number.isFinite(parseAmount(plan)) ? round2(parseAmount(plan)) : null })
          onClose()
        }}
      >
        Ekle
      </button>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */
/*  Üye avatarları için ortak yardımcı                                 */
/* ------------------------------------------------------------------ */

export function MemberChip({ id, name, color }: { id: string; name: string; color: string }) {
  return <Avatar member={{ id, household_id: '', name, color }} size={26} />
}
