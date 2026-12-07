import { StrictMode, useEffect, useLayoutEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BellRing, CheckCircle2, ChevronRight, FlaskConical, Moon, Plus, Sun, Truck, X } from 'lucide-react'
import logo from './assets/sao-paulo-tintas.png'
import { Tintometria } from './Tintometria'
import { Stock } from './Stock'
import { Deliveries } from './Deliveries'
import { nextId, readStore, storeKey } from './model'
import type { DeliveryDraft } from './model'
import './styles.css'

const tabs = [
  { id: 'estoque', label: 'Estoque', title: 'Acompanhamento de estoque', subtitle: 'Alertas calculados pelo estoque físico.', icon: BellRing },
  { id: 'entregas', label: 'Entregas', title: 'Entregas', subtitle: '', icon: Truck },
  { id: 'tintometria', label: 'Tintometria', title: 'Orçamento tintométrico', subtitle: 'Simulador local com receitas e preços fictícios.', icon: FlaskConical },
] as const

function App() {
  const [noturno, setNoturno] = useState(() => {
    try {
      const salvo = localStorage.getItem('estoquecontrol.tema')
      if (salvo === 'dark' || salvo === 'light') return salvo === 'dark'
    } catch { /* O tema pode ser usado mesmo sem armazenamento. */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = noturno ? 'dark' : 'light'
  }, [noturno])
  function alternarTema() {
    setNoturno(!noturno)
    try {
      localStorage.setItem('estoquecontrol.tema', noturno ? 'light' : 'dark')
    } catch { /* Mantém a seleção durante esta sessão. */ }
  }
  const [store, setStore] = useState(readStore)
  const [active, setActive] = useState(() => Math.max(0, tabs.findIndex(item => '#' + item.id === window.location.hash)))
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState('')
  const [storageAvailable, setStorageAvailable] = useState(true)
  const tab = tabs[active]

  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(store))
    } catch {
      setStorageAvailable(false)
    }
  }, [store])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timer)
  }, [message])

  function selectTab(index: number) {
    setActive(index)
    setCreating(false)
  }

  function handleTabKey(event: KeyboardEvent<HTMLElement>) {
    let next: number
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (active + tabs.length - 1) % tabs.length
        break
      case 'ArrowRight':
      case 'ArrowDown':
        next = (active + 1) % tabs.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = tabs.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    selectTab(next)
    document.getElementById(`tab-${tabs[next].id}`)?.focus()
  }

  function setMinimum(productId: string, minimum: number) {
    setStore((current) => ({
      ...current,
      products: current.products.map((product) => product.id === productId ? { ...product, minimum } : product),
    }))
    setMessage('Estoque mínimo atualizado.')
  }

  function createDelivery(draft: DeliveryDraft) {
    setStore((current) => ({
      ...current,
      deliveries: [...current.deliveries, { ...draft, id: nextId(current.deliveries) }],
    }))
    setMessage(`DAV ${draft.dav} cadastrado em ${draft.region}.`)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="logo-frame">
          <img src={logo} alt="São Paulo Tintas Home Center" width="365" height="263" />
        </div>
        <div className="sidebar-nav">
          <p className="nav-caption">Operações</p>
          <div className="tab-list" role="tablist" aria-label="Operações da loja" onKeyDown={handleTabKey}>
            {tabs.map(({ id, label, icon: Icon }, index) => (
              <button type="button" key={id} className="tab" role="tab" id={`tab-${id}`} aria-label={label}
                aria-selected={active === index} aria-controls={`panel-${id}`} tabIndex={active === index ? 0 : -1} onClick={() => selectTab(index)}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
                {active === index && <ChevronRight size={16} className="tab-indicator" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
        <p className="sidebar-note">{storageAvailable ? 'Os dados de demonstração ficam neste navegador.' : 'O navegador bloqueou o salvamento local.'}</p>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <p>Painel da loja</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="button button-secondary button-small" aria-pressed={noturno} onClick={alternarTema}>
              {noturno ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />} Modo noturno
            </button>
            <span className="demo-pill"><FlaskConical size={15} aria-hidden="true" /> Modo demonstração</span>
          </div>
        </header>
        <main className="page">
          <div className="page-heading">
            <div><h1>{tab.title}</h1>{tab.subtitle && <p>{tab.subtitle}</p>}</div>
            {tab.id === 'entregas' && <button type="button" className="button button-primary" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" /> Nova entrega</button>}
          </div>
          <section id="panel-estoque" role="tabpanel" aria-labelledby="tab-estoque" hidden={tab.id !== 'estoque'}>
            <Stock products={store.products} setMinimum={setMinimum} />
          </section>
          <section id="panel-entregas" role="tabpanel" aria-labelledby="tab-entregas" hidden={tab.id !== 'entregas'}>
            <Deliveries deliveries={store.deliveries} create={createDelivery} open={tab.id === 'entregas' && creating} close={() => setCreating(false)} />
          </section>
          <section id="panel-tintometria" role="tabpanel" aria-labelledby="tab-tintometria" hidden={tab.id !== 'tintometria'}>{tab.id === 'tintometria' && <Tintometria />}</section>
        </main>
      </div>
      <div role="status" className={message ? 'toast' : 'sr-only'}>
        {message && <><CheckCircle2 size={19} aria-hidden="true" className="shrink-0 text-brand-700" /><span>{message}</span><button type="button" className="icon-button" aria-label="Dispensar mensagem" onClick={() => setMessage('')}><X size={16} aria-hidden="true" /></button></>}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
