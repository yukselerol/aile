import { useMemo, useState } from 'react'
import { Plus, CheckCircle2, ClipboardList, Lock } from 'lucide-react'
import { useStore } from '../lib/store'
import { dueLabel, todayISO } from '../lib/format'
import { Avatar, EmptyState, Segmented } from '../components/ui'
import { TodoSheet } from '../components/forms'
import type { Todo } from '../lib/types'

type Filter = 'today' | 'upcoming' | 'all' | 'done'

export default function TodosPage() {
  const todos = useStore((s) => s.data.todos)
  const members = useStore((s) => s.data.members)
  const toggleTodo = useStore((s) => s.toggleTodo)
  const [filter, setFilter] = useState<Filter>('today')
  const [edit, setEdit] = useState<Todo | null>(null)
  const [creating, setCreating] = useState(false)

  const list = useMemo(() => {
    const t = todayISO()
    const base = todos.filter((x) => {
      if (filter === 'done') return x.done
      if (x.done) return false
      if (filter === 'today') return !x.due || x.due <= t
      if (filter === 'upcoming') return !!x.due && x.due > t
      return true
    })
    return base.sort((a, b) => {
      const ad = a.due ?? '9999-12-31'
      const bd = b.due ?? '9999-12-31'
      if (ad !== bd) return ad.localeCompare(bd)
      return a.created_at.localeCompare(b.created_at)
    })
  }, [todos, filter])

  const counts = useMemo(() => {
    const t = todayISO()
    return {
      today: todos.filter((x) => !x.done && (!x.due || x.due <= t)).length,
      upcoming: todos.filter((x) => !x.done && !!x.due && x.due > t).length,
      done: todos.filter((x) => x.done).length
    }
  }, [todos])

  const avatarOf = (id: string | null) => members.find((m) => m.id === id) ?? null

  return (
    <div className="container safe-top">
      <header className="page-head">
        <div>
          <h1 className="page-title">Yapılacaklar</h1>
          <div className="page-sub">
            {counts.today} bugün · {counts.upcoming} yaklaşan
          </div>
        </div>
      </header>

      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'today', label: `Bugün ${counts.today || ''}`.trim() },
          { value: 'upcoming', label: `Yaklaşan ${counts.upcoming || ''}`.trim() },
          { value: 'all', label: 'Tümü' },
          { value: 'done', label: `Bitti ${counts.done || ''}`.trim() }
        ]}
      />

      <div className="card mt-3">
        {list.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={20} />}
            title={filter === 'done' ? 'Henüz tamamlanan yok' : 'Liste temiz'}
            text={filter === 'done' ? 'Bir işi işaretlediğinde burada toplanır.' : 'Sağ alttaki + ile ilk işi ekle.'}
          />
        ) : (
          list.map((t) => {
            const a = avatarOf(t.assignee)
            const dl = dueLabel(t.due)
            return (
              <div
                className="row"
                key={t.id}
                style={t.is_private ? { boxShadow: 'inset 3px 0 0 var(--brand)', background: 'color-mix(in srgb, var(--brand-soft) 55%, var(--surface))' } : undefined}
              >
                <button className="check" data-on={t.done} onClick={() => void toggleTodo(t.id)} aria-label="Tamamla" type="button">
                  <CheckCircle2 size={15} strokeWidth={3} />
                </button>
                <button className="row-main text-left" onClick={() => setEdit(t)} type="button">
                  <div
                    className="row-title"
                    style={{
                      textDecoration: t.done ? 'line-through' : 'none',
                      opacity: t.done ? 0.55 : 1,
                      whiteSpace: 'normal',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical'
                    }}
                  >
                    {t.is_private ? <Lock size={13} className="inline mr-1 -mt-0.5" style={{ color: 'var(--brand)' }} /> : null}
                    {t.title}
                  </div>
                  <div className="row-sub">
                    {t.is_private ? 'Sadece ben · ' : ''}
                    {t.note ? `${t.note} · ` : ''}
                    {t.due ? dl.text : 'Tarihsiz'}
                  </div>
                </button>
                {a ? <Avatar member={a} size={28} /> : null}
              </div>
            )
          })
        )}
      </div>

      <button className="fab" onClick={() => setCreating(true)} aria-label="Yeni yapılacak" type="button">
        <Plus size={26} />
      </button>

      {creating && <TodoSheet onClose={() => setCreating(false)} />}
      {edit && <TodoSheet todo={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
