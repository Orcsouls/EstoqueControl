import { lazy, Suspense, useMemo, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { ClipboardCheck, Clock3, Map, MapPin, Truck } from 'lucide-react'
import { deliveryStatuses, deliveryVehicles, regions, scheduleOrder } from './model'
import type { Delivery, DeliveryDraft } from './model'
import { FormActions, Modal, SelectField } from './ui'

const DeliveryMap = lazy(() => import('./DeliveryMap'))

const views = [
  { id: 'agenda', label: 'Agenda', icon: Clock3 },
  { id: 'regions', label: 'Por região', icon: MapPin },
  { id: 'map', label: 'Mapa', icon: Map },
] as const
export type UpdateDelivery = (id: number, changes: Partial<Pick<Delivery, 'status' | 'vehicle' | 'coordinates'>>) => void

export function Deliveries({ deliveries, create, update, active, open, close }: {
  deliveries: Delivery[]; create: (draft: DeliveryDraft) => void; update: UpdateDelivery
  active: boolean; open: boolean; close: () => void
}) {
  const [view, setView] = useState<(typeof views)[number]['id']>('agenda')
  const ordered = useMemo(() => [...deliveries].sort((a, b) => scheduleOrder(a) - scheduleOrder(b)), [deliveries])
  const allRegions = [...new Set([...regions, ...ordered.map((item) => item.region)])]

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const current = views.findIndex(({ id }) => id === view)
    const offset = event.key === 'ArrowLeft' ? -1 : 1
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 : (current + offset + views.length) % views.length
    setView(views[index].id)
    document.getElementById(`delivery-tab-${views[index].id}`)?.focus()
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Organização das entregas" onKeyDown={onTabKey}>
        {views.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" className="button button-secondary delivery-tab"
          id={`delivery-tab-${id}`} aria-selected={view === id} aria-controls={`delivery-panel-${id}`} tabIndex={view === id ? 0 : -1} onClick={() => setView(id)}><Icon size={16} aria-hidden="true" /> {label}</button>)}
      </div>
      <section role="tabpanel" id="delivery-panel-agenda" aria-labelledby="delivery-tab-agenda" hidden={view !== 'agenda'}>
        <DeliveryList heading="Por horário" items={ordered} update={update} showRegion />
      </section>
      <section role="tabpanel" id="delivery-panel-regions" aria-labelledby="delivery-tab-regions" hidden={view !== 'regions'}>
        <div className="work-grid">
          {allRegions.map((region) => <DeliveryList key={region} heading={region} items={ordered.filter((item) => item.region === region)} update={update} />)}
        </div>
      </section>
      <section role="tabpanel" id="delivery-panel-map" aria-labelledby="delivery-tab-map" hidden={view !== 'map'}>
        {active && view === 'map' && (
          <Suspense fallback={<p role="status" className="panel p-4 text-sm">Carregando o mapa…</p>}>
            <DeliveryMap deliveries={ordered} update={update} />
          </Suspense>
        )}
      </section>
      {open && <DeliveryForm close={close} create={create} />}
    </>
  )
}

function DeliveryList({ heading, items, update, showRegion = false }: {
  heading: string; items: Delivery[]; update: UpdateDelivery; showRegion?: boolean
}) {
  const Icon = showRegion ? Clock3 : MapPin
  return (
    <article className="panel min-w-0 overflow-hidden">
      <header className="group-header bg-brand-50 text-brand-800"><h2><Icon size={17} aria-hidden="true" />{heading}</h2><span>{items.length} {items.length === 1 ? 'entrega' : 'entregas'}</span></header>
      {items.length ? <ol className="divide-y divide-line px-3 sm:px-4">
        {items.map((item) => <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 py-3">
          <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-bold text-brand-800 tabular-nums">{item.time || '—'}</span>
          <div className="wrap-anywhere">
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <strong>{item.customer}</strong><span className="text-slate-600">DAV {item.dav}</span>
              {showRegion && <span className="text-xs font-semibold text-brand-800">{item.region}</span>}
            </p>
            <p className="text-sm">{item.address}</p>
            {item.notes && <p className="text-xs text-slate-600">OBS · {item.notes}</p>}
            {item.legacyDate && <p className="text-xs text-slate-600">{item.legacyDate.split('-').reverse().join('/')}</p>}
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              <label className="form-label min-w-36">Situação
                <SelectField icon={ClipboardCheck} aria-label={`Situação — DAV ${item.dav}`} value={item.status} onChange={(event) => {
                  const status = deliveryStatuses.find((value) => value === event.target.value)
                  if (status) update(item.id, { status })
                }}>
                  {deliveryStatuses.map((status) => <option key={status}>{status}</option>)}
                </SelectField>
              </label>
              <label className="form-label min-w-36">Veículo
                <SelectField icon={Truck} aria-label={`Veículo — DAV ${item.dav}`} value={item.vehicle ?? ''} onChange={(event) => {
                  const vehicle = deliveryVehicles.find((value) => value === event.target.value)
                  if (vehicle) update(item.id, { vehicle })
                }}>
                  {!item.vehicle && <option value="" disabled>A definir</option>}
                  {deliveryVehicles.map((vehicle) => <option key={vehicle}>{vehicle}</option>)}
                </SelectField>
              </label>
            </div>
          </div>
        </li>)}
      </ol> : <p className="p-4 text-sm text-slate-600">{showRegion ? 'Nenhuma entrega cadastrada.' : 'Sem entregas nesta região.'}</p>}
    </article>
  )
}

function DeliveryForm({ close, create }: { close: () => void; create: (draft: DeliveryDraft) => void }) {
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? '').trim()
    const vehicle = deliveryVehicles.find((value) => value === read('vehicle'))
    const status = deliveryStatuses.find((value) => value === read('status'))
    const draft = { customer: read('customer'), dav: read('dav'), address: read('address'), region: read('region'), time: read('time'), notes: read('notes') }
    if (!draft.customer || !draft.dav || !draft.address || !draft.time || !regions.some((region) => region === draft.region)) {
      setError('Preencha cliente, DAV, endereço, cidade e horário.')
      return
    }
    if (!vehicle || !status) {
      setError('Selecione o veículo e a situação.')
      return
    }
    create({ ...draft, vehicle, status })
    close()
  }

  return (
    <Modal title="Cadastrar entrega" close={close}>
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="form-label">Nome do cliente<input className="field" name="customer" maxLength={90} required autoFocus /></label>
          <label className="form-label">DAV do pedido<input className="field" name="dav" maxLength={24} placeholder="Ex.: 1081" required /></label>
          <label className="form-label sm:col-span-2">Endereço<input className="field" name="address" maxLength={180} placeholder="Rua, número e complemento" required /></label>
          <label className="form-label">Cidade<SelectField icon={MapPin} name="region" required defaultValue=""><option value="" disabled>Selecione a cidade</option>{regions.map((region) => <option key={region}>{region}</option>)}</SelectField></label>
          <label className="form-label">Horário<input className="field" name="time" type="time" required /></label>
          <label className="form-label">Veículo<SelectField icon={Truck} name="vehicle" required defaultValue=""><option value="" disabled>Selecione o veículo</option>{deliveryVehicles.map((vehicle) => <option key={vehicle}>{vehicle}</option>)}</SelectField></label>
          <label className="form-label">Situação<SelectField icon={ClipboardCheck} name="status" defaultValue="Separado">{deliveryStatuses.map((status) => <option key={status}>{status}</option>)}</SelectField></label>
          <label className="form-label sm:col-span-2">Observações (OBS)<textarea className="field resize-y" name="notes" maxLength={240} placeholder="Opcional" rows={2} /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions close={close} submit="Salvar entrega" />
      </form>
    </Modal>
  )
}
