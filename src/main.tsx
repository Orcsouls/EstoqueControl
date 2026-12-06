import { StrictMode, useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BellRing, CheckCircle2, ChevronRight, FlaskConical, PackageCheck, Plus, Truck, X } from 'lucide-react'
import logo from './assets/sao-paulo-tintas.png'
import { Stock } from './Stock'
import { NewReservationButton, Reservations } from './Reservations'
import { Deliveries } from './Deliveries'
import type { DeliveryDraft } from './Deliveries'
import { localDate, nextId, readStore, stockBalances, storeKey } from './model'
import type { DeliveryStatus } from './model'
import './styles.css'

const tabs = [
  { id: 'estoque', label: 'Alertas de estoque', title: 'Alertas de estoque', subtitle: 'Acompanhe o estoque mínimo e organize a reposição por marca.', icon: BellRing },
  { id: 'reservas', label: 'Reservas', title: 'Reservas por pedido', subtitle: 'Separe o material dos pedidos e confira o saldo disponível para venda.', icon: PackageCheck },
  { id: 'entregas', label: 'Entregas', title: 'Agenda de entregas', subtitle: 'Organize entregas por bairro e acompanhe o andamento de cada rota.', icon: Truck },
] as const

function App() {
  const [date, setDate] = useState(localDate)
  const [store, setStore] = useState(() => readStore(date))
  const [active, setActive] = useState(0)
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState('')
  const [storageAvailable, setStorageAvailable] = useState(true)
  const tab = tabs[active]
  const balances = stockBalances(store)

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
  }

  function createReservation(order: string, productId: string, quantity: number) {
    setStore((current) => {
      const product = stockBalances(current).find(({ id }) => id === productId)
      if (!product || quantity > product.available) return current
      return {
        ...current,
        reservations: [...current.reservations, {
          id: nextId(current.reservations), order, productId, quantity, released: false,
        }],
      }
    })
    setMessage(`Reserva registrada para o pedido #${order}.`)
  }

  function releaseReservation(id: number) {
    setStore((current) => ({
      ...current,
      reservations: current.reservations.map((item) => item.id === id ? { ...item, released: true } : item),
    }))
    setMessage('Reserva liberada. As unidades voltaram ao saldo disponível.')
  }

  function createDelivery(draft: DeliveryDraft) {
    setStore((current) => ({
      ...current,
      deliveries: [...current.deliveries, { ...draft, id: nextId(current.deliveries), status: 'Agendada' }],
    }))
    setMessage(`Entrega do pedido #${draft.order} agendada.`)
  }

  function changeStatus(id: number, status: DeliveryStatus) {
    setStore((current) => ({
      ...current,
      deliveries: current.deliveries.map((stop) => stop.id === id ? { ...stop, status } : stop),
    }))
    setMessage('Situação da entrega atualizada.')
  }

  function moveStop(from: number, to: number) {
    setStore((current) => {
      const deliveries = [...current.deliveries]
      const oldIndex = deliveries.findIndex(({ id }) => id === from)
      const newIndex = deliveries.findIndex(({ id }) => id === to)
      if (oldIndex === -1 || newIndex === -1) return current
      const previous = deliveries[oldIndex]
      deliveries[oldIndex] = deliveries[newIndex]
      deliveries[newIndex] = previous
      return { ...current, deliveries }
    })
    setMessage('Ordem das paradas atualizada.')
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
                {id === 'estoque' ? <><span className="sm:hidden">Estoque</span><span className="hidden sm:inline">Alertas de estoque</span></> : <span>{label}</span>}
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
          <span className="demo-pill"><FlaskConical size={15} aria-hidden="true" /> Modo demonstração</span>
        </header>
        <main className="page">
          <div className="page-heading">
            <div><h1>{tab.title}</h1><p>{tab.subtitle}</p></div>
            {tab.id === 'reservas' && <NewReservationButton onClick={() => setCreating(true)} />}
            {tab.id === 'entregas' && <button type="button" className="button button-primary" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" /> Agendar entrega</button>}
          </div>
          <section id="panel-estoque" role="tabpanel" aria-labelledby="tab-estoque" hidden={tab.id !== 'estoque'}>
            <Stock balances={balances} setMinimum={setMinimum} notify={setMessage} />
          </section>
          <section id="panel-reservas" role="tabpanel" aria-labelledby="tab-reservas" hidden={tab.id !== 'reservas'}>
            <Reservations balances={balances} items={store.reservations} create={createReservation} release={releaseReservation} open={tab.id === 'reservas' && creating} close={() => setCreating(false)} />
          </section>
          <section id="panel-entregas" role="tabpanel" aria-labelledby="tab-entregas" hidden={tab.id !== 'entregas'}>
            <Deliveries deliveries={store.deliveries} date={date} setDate={setDate} create={createDelivery}
              changeStatus={changeStatus} move={moveStop} open={tab.id === 'entregas' && creating} close={() => setCreating(false)} />
          </section>
        </main>
      </div>
      <div role="status" className={message ? 'toast' : 'sr-only'}>
        {message && <><CheckCircle2 size={19} aria-hidden="true" className="shrink-0 text-brand-700" /><span>{message}</span><button type="button" className="icon-button" aria-label="Dispensar mensagem" onClick={() => setMessage('')}><X size={16} aria-hidden="true" /></button></>}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
