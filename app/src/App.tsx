import { useEffect, useState } from 'react'
import { Home, CheckSquare, ShoppingCart, Wallet, RefreshCw, AlertTriangle } from 'lucide-react'
import { useStore } from './lib/store'
import AuthPage from './pages/Auth'
import Onboarding from './pages/Onboarding'
import TodayPage from './pages/Today'
import TodosPage from './pages/Todos'
import ShoppingPage from './pages/Shopping'
import MoneyPage from './pages/Money'
import Settings from './pages/Settings'
import LockScreen from './pages/LockScreen'
import { hasPin, clearPin, clearLockedAt, markBackgrounded, shouldLockOnResume } from './lib/lock'
import { ConfirmHost, ErrorBoundary, Toast, applyTheme, confirmAction, getTheme, useThemeListener } from './components/ui'

type Tab = 'today' | 'todos' | 'shopping' | 'money'

export default function App() {
  return (
    <ErrorBoundary>
      <Shell />
    </ErrorBoundary>
  )
}

function Shell() {
  const status = useStore((s) => s.status)
  const error = useStore((s) => s.error)
  const init = useStore((s) => s.init)
  const data = useStore((s) => s.data)
  const signOut = useStore((s) => s.signOut)
  const [tab, setTab] = useState<Tab>('today')
  const [settings, setSettings] = useState(false)
  const [locked, setLocked] = useState(() => hasPin())

  useThemeListener()

  useEffect(() => {
    applyTheme(getTheme())
    void init()
  }, [init])

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') markBackgrounded()
      else if (shouldLockOnResume()) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  if (locked) {
    return (
      <>
        <LockScreen
          onUnlock={() => {
            clearLockedAt()
            setLocked(false)
          }}
          onForgot={async () => {
            const ok = await confirmAction('PIN sıfırlanacak ve oturum kapanacak. Devam edilsin mi?', {
              ok: 'Devam',
              danger: true
            })
            if (!ok) return
            clearPin()
            clearLockedAt()
            setLocked(false)
            await signOut()
          }}
        />
        <Toast />
        <ConfirmHost />
      </>
    )
  }

  if (status === 'boot') return <Splash />

  if (status === 'auth') return <AuthPage />
  if (status === 'onboarding') return <Onboarding />

  if (status === 'error') {
    return (
      <div className="min-h-full flex flex-col items-center justify-center px-8 text-center" style={{ background: 'var(--bg)' }}>
        <AlertTriangle size={34} style={{ color: 'var(--red)' }} />
        <h1 className="text-[20px] font-bold mt-3">Bağlantı kurulamadı</h1>
        <p className="text-[13.5px] mt-1 mb-5" style={{ color: 'var(--muted)' }}>
          {error || 'İnternet bağlantını kontrol edip tekrar dene.'}
        </p>
        <button className="btn btn-primary" onClick={() => void init()} type="button">
          <RefreshCw size={16} /> Tekrar dene
        </button>
      </div>
    )
  }

  if (settings) {
    return (
      <>
        <Settings onClose={() => setSettings(false)} />
        <Toast />
      </>
    )
  }

  const openTodos = data.todos.filter((t) => !t.done).length
  const openItems = data.items.filter((i) => !i.checked).length

  return (
    <div className="app">
      {tab === 'today' && <TodayPage onOpenSettings={() => setSettings(true)} onGo={setTab} />}
      {tab === 'todos' && <TodosPage />}
      {tab === 'shopping' && <ShoppingPage />}
      {tab === 'money' && <MoneyPage />}

      <nav className="nav" aria-label="Ana menü">
        <div className="nav-inner">
          <button className="nav-btn" data-on={tab === 'today'} onClick={() => setTab('today')} type="button">
            <Home size={21} />
            Bugün
          </button>
          <button className="nav-btn" data-on={tab === 'todos'} onClick={() => setTab('todos')} type="button">
            <CheckSquare size={21} />
            İşler
            {openTodos > 0 && <span className="nav-dot">{openTodos > 99 ? '99+' : openTodos}</span>}
          </button>
          <button className="nav-btn" data-on={tab === 'shopping'} onClick={() => setTab('shopping')} type="button">
            <ShoppingCart size={21} />
            Alışveriş
            {openItems > 0 && <span className="nav-dot">{openItems > 99 ? '99+' : openItems}</span>}
          </button>
          <button className="nav-btn" data-on={tab === 'money'} onClick={() => setTab('money')} type="button">
            <Wallet size={21} />
            Para
          </button>
        </div>
      </nav>

      <Toast />
      <ConfirmHost />
    </div>
  )
}

function Splash() {
  return (
    <div className="min-h-full flex flex-col items-center justify-center" style={{ background: 'var(--bg)' }}>
      <img
        src={`${import.meta.env.BASE_URL}logo.png`}
        alt="Aile İşleri"
        width={64}
        height={64}
        className="w-16 h-16 rounded-2xl object-cover"
        style={{ boxShadow: 'var(--shadow)' }}
      />
      <div className="mt-4 text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
        Yükleniyor…
      </div>
    </div>
  )
}
