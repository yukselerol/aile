import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Segmented } from '../components/ui'
import { TxSheet } from '../components/forms'
import Overview from './money/Overview'
import Cards from './money/Cards'
import Bills from './money/Bills'
import Debts from './money/Debts'
import Budget from './money/Budget'

type Tab = 'overview' | 'cards' | 'bills' | 'debts' | 'budget'

export default function MoneyPage() {
  const [tab, setTab] = useState<Tab>('overview')
  const [txOpen, setTxOpen] = useState(false)

  return (
    <div className="container safe-top">
      <header className="page-head">
        <div>
          <h1 className="page-title">Para</h1>
          <div className="page-sub">Ev bütçesi, kartlar, faturalar</div>
        </div>
        <button className="icon-btn" onClick={() => setTxOpen(true)} aria-label="Hareket ekle" style={{ background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'transparent' }}>
          <Plus size={20} />
        </button>
      </header>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Özet' },
          { value: 'cards', label: 'Kartlar' },
          { value: 'bills', label: 'Faturalar' },
          { value: 'debts', label: 'Alacak' },
          { value: 'budget', label: 'Bütçe' }
        ]}
      />

      <div className="mt-3">
        {tab === 'overview' && <Overview onAdd={() => setTxOpen(true)} />}
        {tab === 'cards' && <Cards />}
        {tab === 'bills' && <Bills />}
        {tab === 'debts' && <Debts />}
        {tab === 'budget' && <Budget />}
      </div>

      {txOpen && <TxSheet onClose={() => setTxOpen(false)} />}
    </div>
  )
}
