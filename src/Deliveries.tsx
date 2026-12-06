import { useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, CheckCheck, ChevronDown, ChevronUp, Clock3, MapPin, Route, Truck } from 'lucide-react'
import { awaitingDelivery, dayRoutes, deliveryStatuses, mapLinks, orders, routeKey, showDate } from './model'
import type { Delivery, DeliveryStatus } from './model'
import { FormActions, Metric, Modal, OrderSelect } from './ui'

export type DeliveryDraft = Omit<Delivery, 'id' | 'status'>

export function Deliveries({ deliveries, date, setDate, create, changeStatus, move, open, close }: {
  deliveries: Delivery[]
  date: string
  setDate: (date: string) => void
  create: (draft: DeliveryDraft) => void
  changeStatus: (id: number, status: DeliveryStatus) => void
  move: (from: number, to: number) => void
  open: boolean
  close: () => void
}) {
  const [routeChoice, setRouteChoice] = useState('')
  const day = deliveries.filter((stop) => stop.date === date)
  const routes = dayRoutes(day)
  const route = routes.find(({ key }) => key === routeChoice) ?? routes[0]
  const links = mapLinks(route?.stops ?? [])

  function addStop(draft: DeliveryDraft) {
    create(draft)
    setDate(draft.date)
    setRouteChoice(routeKey(draft.neighborhood, draft.city))
    close()
  }

  return (
    <>
      <div className="metrics">
        <Metric label="Entregas no dia" value={day.length} icon={CalendarDays} />
        <Metric label="Em aberto" value={day.filter(awaitingDelivery).length} icon={Truck} tone="amber" />
        <Metric label="Entregues" value={day.filter((stop) => stop.status === 'Entregue').length} icon={CheckCheck} tone="green" />
      </div>
      <div className="dashboard-grid">
        <article className="panel min-w-0 overflow-hidden" aria-labelledby="route-title">
          <header className="panel-head">
            <div>
              <h2 id="route-title">{route ? `Rota · ${route.neighborhood}` : 'Entregas do dia'}</h2>
              <p>{showDate(date)}{route ? ` · ${route.stops.length} ${route.stops.length === 1 ? 'parada' : 'paradas'}` : ''}</p>
            </div>
            {links.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {links.map((link, index) => (
                  <a key={`${index}-${link}`} className="button button-secondary" href={link} target="_blank" rel="noopener noreferrer">
                    <MapPin size={17} aria-hidden="true" /> {links.length === 1 ? 'Abrir no mapa' : `Trecho ${index + 1} no mapa`}
                  </a>
                ))}
              </div>
            )}
          </header>
          {route ? (
            <ol aria-label={`Ordem das entregas em ${route.neighborhood}`} className="divide-y divide-line border-t border-line">
              {route.stops.map((stop, index) => (
                <li key={stop.id} className="delivery-stop">
                  <span className="grid size-9 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-800" aria-hidden="true">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">#{stop.order} · {orders[stop.order]}</p>
                    <p className="wrap-anywhere text-sm text-slate-600">{stop.address}</p>
                    {stop.window && <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600"><Clock3 size={13} aria-hidden="true" />{stop.window}</p>}
                  </div>
                  <select className="field select delivery-status" aria-label={`Situação da entrega ${stop.order}`} value={stop.status} onChange={(event) => changeStatus(stop.id, event.target.value as DeliveryStatus)}>
                    {deliveryStatuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                  <div className="flex gap-1">
                    <button type="button" className="icon-button" disabled={index === 0} aria-label={`Subir parada do pedido ${stop.order}`} onClick={() => move(stop.id, route.stops[index - 1].id)}><ChevronUp size={18} aria-hidden="true" /></button>
                    <button type="button" className="icon-button" disabled={index === route.stops.length - 1} aria-label={`Descer parada do pedido ${stop.order}`} onClick={() => move(stop.id, route.stops[index + 1].id)}><ChevronDown size={18} aria-hidden="true" /></button>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="border-t border-line p-5 text-sm text-slate-600">Nenhuma entrega agendada para esta data.</p>}
        </article>
        <aside className="panel" aria-labelledby="neighborhoods-title">
          <header className="panel-head">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><Route size={18} aria-hidden="true" /></span>
              <div><h2 id="neighborhoods-title">Rotas por bairro</h2><p>Selecione um bairro para ver as paradas.</p></div>
            </div>
          </header>
          <div className="grid gap-3 px-4 pb-5 sm:px-5">
            <label className="form-label">
              Data da agenda
              <input type="date" required className="field min-w-0" value={date} onChange={(event) => { if (event.target.value) setDate(event.target.value) }} />
            </label>
            <div className="grid gap-2">
              {routes.map((group) => (
                <button key={group.key} type="button" className="route-button" aria-pressed={group.key === route?.key} onClick={() => setRouteChoice(group.key)}>
                  <MapPin size={17} aria-hidden="true" className="shrink-0 text-brand-700" />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-semibold">{group.neighborhood}</span>
                    <span className="block text-xs text-slate-600">{group.city}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-brand-800">{group.stops.filter((stop) => stop.status === 'Entregue').length}/{group.stops.length} entregues</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
      {open && <DeliveryForm date={date} city={route?.city ?? ''} deliveries={deliveries} close={close} save={addStop} />}
    </>
  )
}

function DeliveryForm({ date, city, deliveries, save, close }: {
  date: string
  city: string
  deliveries: Delivery[]
  save: (draft: DeliveryDraft) => void
  close: () => void
}) {
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    const draft = {
      order: field('order'),
      date: field('date'),
      neighborhood: field('neighborhood'),
      city: field('city'),
      address: field('address'),
      window: field('window'),
    }
    if (!draft.neighborhood || !draft.city || !draft.address) {
      setError('Informe o bairro, a cidade e o endereço.')
      return
    }
    if (deliveries.some((delivery) => delivery.date === draft.date && delivery.order === draft.order)) {
      setError('Este pedido já tem uma entrega na data selecionada.')
      return
    }
    save(draft)
  }

  return (
    <Modal title="Agendar entrega" close={close}>
      <form className="grid gap-4" onSubmit={submit} onChange={() => setError('')}>
        <label className="form-label">Pedido <OrderSelect /></label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="form-label">Data<input className="field min-w-0" name="date" type="date" defaultValue={date} required /></label>
          <label className="form-label">Horário combinado<input className="field" name="window" maxLength={50} placeholder="Ex.: 09h–11h" /></label>
        </div>
        <label className="form-label">Rua e número<input className="field" name="address" maxLength={100} required /></label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="form-label">Bairro<input className="field" name="neighborhood" maxLength={40} required /></label>
          <label className="form-label">Cidade e UF<input className="field" name="city" maxLength={40} defaultValue={city} required /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions close={close} submit="Agendar entrega" />
      </form>
    </Modal>
  )
}
