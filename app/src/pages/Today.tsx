import { useMemo, useState } from 'react'
import { Wallet, CheckCircle2, ShoppingCart, Receipt, ChevronRight, Plus, CloudOff, RefreshCw, Lock, CalendarClock, CheckSquare } from 'lucide-react'
import { useStore } from '../lib/store'
import { dueLabel, fmtDate, money, todayISO, toISO } from '../lib/format'
import { monthStats, upcomingPayments } from '../lib/derive'
import { Avatar, EmptyState } from '../components/ui'
import { TodoSheet, TxSheet, ItemSheet } from '../components/forms'

function greeting() {
  const h = new Date().getHours()
  if (h < 6) return 'İyi geceler'
  if (h < 12) return 'Günaydın'
  if (h < 18) return 'İyi günler'
  return 'İyi akşamlar'
}

export default function TodayPage({ onOpenSettings, onGo }: { onOpenSettings: () => void; onGo: (t: 'todos' | 'shopping' | 'money') => void }) {
  const data = useStore((s) => s.data)
  const online = useStore((s) => s.online)
  const busy = useStore((s) => s.busy)
  const sync = useStore((s) => s.sync)
  const pending = useStore((s) => s.pending)
  const toggleTodo = useStore((s) => s.toggleTodo)
  const toggleItem = useStore((s) => s.toggleItem)

  const [todoOpen, setTodoOpen] = useState(false)
  const [txOpen, setTxOpen] = useState(false)
  const [itemOpen, setItemOpen] = useState(false)

  const month = todayISO().slice(0, 7)
  const stats = useMemo(() => monthStats(data.transactions, data.categories, month), [data.transactions, data.categories, month])
  const upcoming = useMemo(() => upcomingPayments(data.bills, data.accounts, data.debts), [data.bills, data.accounts, data.debts])
  const openTodos = useMemo(
    () => data.todos.filter((t) => !t.done && (!t.due || t.due <= todayISO())).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')),
    [data.todos]
  )
  const openItems = useMemo(() => data.items.filter((i) => !i.checked), [data.items])
  const soon = upcoming.filter((u) => !u.date || u.date <= addDays(7))
  const soonTotal = soon.reduce((s, u) => s + u.amount, 0)
  const mine = (id: string | null) => data.members.find((m) => m.id === id) ?? null

  return (
    <div className="container safe-top">
      <header className="page-head">
        <div>
          <div className="text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
            {new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <h1 className="page-title">
            {greeting()}, {(data.me?.name || 'aile').split(' ')[0]}
          </h1>
        </div>
        <button className="icon-btn" onClick={onOpenSettings} aria-label="Ayarlar" style={{ border: 'none', background: 'transparent' }}>
          <Avatar member={data.me} size={38} />
        </button>
      </header>

      {(!online || pending > 0) && (
        <div
          className="flex items-center gap-2 text-[12.5px] font-semibold rounded-xl px-3 py-2 mb-3"
          style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}
        >
          <CloudOff size={15} />
          {!online ? 'Çevrimdışısın — değişiklikler bağlanınca eşitlenecek.' : `${pending} değişiklik eşitlenmeyi bekliyor.`}
          <button className="ml-auto inline-flex items-center gap-1" onClick={() => void sync()} type="button">
            <RefreshCw size={13} className={busy ? 'animate-spin' : ''} /> Dene
          </button>
        </div>
      )}

      <div className="stat-grid">
        <button className="stat text-left" onClick={() => onGo('money')} type="button">
          <div className="stat-label flex items-center gap-1.5">
            <Wallet size={12} /> Bu ay kalan
          </div>
          <div className="stat-value num" style={{ color: stats.remaining < 0 ? 'var(--red)' : 'var(--text)' }}>
            {money(stats.remaining)}
          </div>
          <div className="mt-2 bar">
            <i
              style={{
                width: `${stats.plan > 0 ? Math.min(100, (stats.expense / stats.plan) * 100) : 0}%`,
                background: stats.remaining < 0 ? 'var(--red)' : 'var(--brand)'
              }}
            />
          </div>
        </button>
        <button className="stat text-left" onClick={() => onGo('todos')} type="button">
          <div className="stat-label flex items-center gap-1.5">
            <CheckSquare size={12} /> Açık iş
          </div>
          <div className="stat-value num">{openTodos.length}</div>
          <div className="text-[12px] mt-1" style={{ color: 'var(--muted)' }}>
            {data.todos.filter((t) => t.done).length} tamamlandı
          </div>
        </button>
        <button className="stat text-left" onClick={() => onGo('shopping')} type="button">
          <div className="stat-label flex items-center gap-1.5">
            <ShoppingCart size={12} /> Alışveriş
          </div>
          <div className="stat-value num">{openItems.length}</div>
          <div className="text-[12px] mt-1" style={{ color: 'var(--muted)' }}>
            {data.items.length} ürün
          </div>
        </button>
        <button className="stat text-left" onClick={() => onGo('money')} type="button">
          <div className="stat-label flex items-center gap-1.5">
            <CalendarClock size={12} /> 7 günde ödeme
          </div>
          <div className="stat-value num" style={{ color: soonTotal > 0 ? 'var(--amber)' : 'var(--text)' }}>
            {money(soonTotal)}
          </div>
          <div className="text-[12px] mt-1" style={{ color: 'var(--muted)' }}>
            {soon.length} kalem
          </div>
        </button>
      </div>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Yaklaşan ödemeler</span>
          <button className="text-[12.5px] font-semibold inline-flex items-center" style={{ color: 'var(--brand)' }} onClick={() => onGo('money')} type="button">
            Tümü <ChevronRight size={14} />
          </button>
        </div>
        <div className="card">
          {upcoming.length === 0 ? (
            <EmptyState icon={<Receipt size={20} />} title="Ödeme yok" text="Fatura veya kart eklediğinde burada görünür." />
          ) : (
            upcoming.slice(0, 4).map((u) => {
              const dl = dueLabel(u.date)
              return (
                <div className="row" key={`${u.kind}-${u.id}`}>
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-none"
                    style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                  >
                    {u.kind === 'card' ? <Wallet size={17} /> : <Receipt size={17} />}
                  </div>
                  <div className="row-main">
                    <div className="row-title">{u.title}</div>
                    <div className="row-sub">
                      {u.sub} · {u.date ? fmtDate(u.date) : 'Tarihsiz'}
                    </div>
                  </div>
                  <div className="text-right flex-none">
                    <div className="num font-semibold text-[14.5px]">{money(u.amount)}</div>
                    {u.date && (
                      <span className={`badge ${dl.tone === 'red' ? 'badge-red' : dl.tone === 'amber' ? 'badge-amber' : ''}`}>
                        {dl.text}
                      </span>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Bugünün işleri</span>
          <button className="text-[12.5px] font-semibold inline-flex items-center" style={{ color: 'var(--brand)' }} onClick={() => setTodoOpen(true)} type="button">
            <Plus size={14} /> Ekle
          </button>
        </div>
        <div className="card">
          {openTodos.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={20} />} title="Her şey yolunda" text="Bugün için açık iş yok." />
          ) : (
            openTodos.slice(0, 5).map((t) => {
              const a = mine(t.assignee)
              return (
                <div className="row" key={t.id}>
                  <button className="check" data-on={false} onClick={() => void toggleTodo(t.id)} aria-label="Tamamla">
                    <CheckCircle2 size={15} strokeWidth={3} />
                  </button>
                  <div className="row-main" onClick={() => onGo('todos')}>
                    <div className="row-title">
                      {t.is_private ? <Lock size={12} className="inline mr-1 -mt-0.5" style={{ color: 'var(--brand)' }} /> : null}
                      {t.title}
                    </div>
                    <div className="row-sub">
                      {t.is_private ? 'Sadece ben' : ''}
                      {t.is_private && t.due ? ' · ' : ''}
                      {t.due ? dueLabel(t.due).text : ''}
                    </div>
                  </div>
                  {a && <Avatar member={a} size={28} />}
                </div>
              )
            })
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Alışveriş listesi</span>
          <button className="text-[12.5px] font-semibold inline-flex items-center" style={{ color: 'var(--brand)' }} onClick={() => setItemOpen(true)} type="button">
            <Plus size={14} /> Ekle
          </button>
        </div>
        <div className="card">
          {openItems.length === 0 ? (
            <EmptyState icon={<ShoppingCart size={20} />} title="Liste boş" text="Eve lazım olanı ekle, herkes görsün." />
          ) : (
            openItems.slice(0, 5).map((i) => (
              <div className="row" key={i.id}>
                <button className="check check-round" data-on={false} onClick={() => void toggleItem(i.id)} aria-label="Alındı">
                  <CheckCircle2 size={14} strokeWidth={3} />
                </button>
                <div className="row-main" onClick={() => onGo('shopping')}>
                  <div className="row-title">{i.name}</div>
                  <div className="row-sub">
                    {i.qty ? `${i.qty} · ` : ''}
                    {i.category}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <button className="btn btn-soft btn-block mt-5" onClick={() => setTxOpen(true)} type="button">
        <Wallet size={16} /> Hızlı harcama ekle
      </button>

      <div className="h-4" />

      {todoOpen && <TodoSheet onClose={() => setTodoOpen(false)} />}
      {txOpen && <TxSheet onClose={() => setTxOpen(false)} />}
      {itemOpen && <ItemSheet onClose={() => setItemOpen(false)} />}
    </div>
  )
}

function addDays(n: number): string {
  return toISO(new Date(Date.now() + n * 86400000))
}
