import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, LocateFixed, MapPin, Route } from 'lucide-react'
import mapboxgl from 'mapbox-gl'
import type { GeoJSONSource } from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { deliveryCenters, deliveryVehicles, regions } from './model'
import type { Coordinates, Delivery } from './model'
import type { UpdateDelivery } from './Deliveries'
import { fetchReachableArea, fetchTravelEstimates } from './mapboxRouting'
import type { ReachableArea, TravelEstimate } from './mapboxRouting'

const tokenStorage = 'estoquecontrol.mapbox.public-token'
const publicToken = /^pk\.[\w.-]+$/
const blankArea: ReachableArea = { type: 'FeatureCollection', features: [] }
const km = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

function readToken() {
  try {
    const saved = localStorage.getItem(tokenStorage) ?? ''
    return publicToken.test(saved) ? saved : ''
  } catch {
    return ''
  }
}

type Analysis = {
  key: string
  area: ReachableArea | null
  travel: TravelEstimate[]
  errors: string[]
}

function settledError(name: string, reason: unknown) {
  return `${name} · ${reason instanceof Error ? reason.message : 'Consulta indisponível.'}`
}

export default function DeliveryMap({ deliveries, update }: { deliveries: Delivery[]; update: UpdateDelivery }) {
  const [token, setToken] = useState(readToken)
  const [configuring, setConfiguring] = useState(!token)
  const [tokenError, setTokenError] = useState('')
  const [city, setCity] = useState<(typeof regions)[number]>(regions[0])
  const [vehicle, setVehicle] = useState('all')
  const [minutes, setMinutes] = useState(30)
  const [pinId, setPinId] = useState<number>()
  const [notice, setNotice] = useState('')
  const [analysis, setAnalysis] = useState<Analysis>()
  const [pending, setPending] = useState('')
  const controller = useRef<AbortController | null>(null)
  const visible = useMemo(() => deliveries.filter((item) => vehicle === 'all' || item.vehicle === vehicle), [deliveries, vehicle])
  const activeStops = visible.filter((item) => item.status === 'Separado' || item.status === 'Em Rota')
  const pinnedStops = activeStops.flatMap(({ id, coordinates }) => coordinates ? [{ id, coordinates }] : [])
  const origin = deliveryCenters[city]
  const key = JSON.stringify([city, vehicle, minutes, pinnedStops])
  const result = analysis?.key === key ? analysis : undefined
  const assigning = visible.find(({ id }) => id === pinId)

  useEffect(() => () => { controller.current?.abort() }, [])

  function cancelAnalysis() {
    controller.current?.abort()
    setPending('')
    setAnalysis(undefined)
  }

  function configureToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('token') ?? '').trim()
    if (!publicToken.test(value)) {
      setTokenError('Informe um token público do Mapbox que comece com pk.')
      return
    }
    cancelAnalysis()
    setToken(value)
    setTokenError('')
    setConfiguring(false)
    try {
      localStorage.setItem(tokenStorage, value)
      setNotice('')
    } catch {
      setNotice('O token estará disponível durante esta sessão.')
    }
  }

  async function calculate() {
    if (!token) return
    controller.current?.abort()
    const request = new AbortController()
    controller.current = request
    setPending(key)
    setAnalysis(undefined)
    const [area, travel] = await Promise.allSettled([
      fetchReachableArea(origin, minutes, token, request.signal),
      fetchTravelEstimates(origin, pinnedStops, token, request.signal),
    ])
    if (request.signal.aborted) return
    setAnalysis({
      key,
      area: area.status === 'fulfilled' ? area.value : null,
      travel: travel.status === 'fulfilled' ? travel.value : [],
      errors: [
        ...(area.status === 'rejected' ? [settledError('Área de alcance', area.reason)] : []),
        ...(travel.status === 'rejected' ? [settledError('Tempos e distâncias', travel.reason)] : []),
      ],
    })
    setPending('')
  }

  function placePin(coordinates: Coordinates) {
    if (!assigning) return
    cancelAnalysis()
    update(assigning.id, { coordinates })
    setPinId(undefined)
    setNotice(`Ponto do DAV ${assigning.dav} salvo.`)
  }

  return (
    <div className="grid gap-4">
      <section className="panel p-4 sm:p-5" aria-label="Configuração do mapa e da análise">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Cascavel, Pindoretama e Beberibe</h2>
            <p className="mt-1 text-sm text-slate-600">Área de alcance, tempos e distâncias a partir da sede escolhida.</p>
          </div>
          {!configuring && <button className="button button-secondary" type="button" onClick={() => setConfiguring(true)}><KeyRound size={16} aria-hidden="true" /> Trocar token</button>}
        </div>
        {configuring && (
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={configureToken}>
            <label className="form-label w-full sm:max-w-100">Token público do Mapbox
              <input className="field" type="password" name="token" autoComplete="off" placeholder="pk.…" required />
            </label>
            <button className="button button-primary" type="submit">{token ? 'Atualizar token' : 'Ativar mapa'}</button>
            {token && <button className="button button-secondary" type="button" onClick={() => { setConfiguring(false); setTokenError('') }}>Cancelar</button>}
            {tokenError && <p className="form-error w-full" role="alert">{tokenError}</p>}
            <p className="w-full text-sm text-slate-600">Use o token público da sua <a className="font-semibold text-brand-800 underline" target="_blank" rel="noreferrer" href="https://account.mapbox.com/access-tokens/">conta Mapbox</a>. Ele fica salvo neste navegador.</p>
          </form>
        )}
        {token && (
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <label className="form-label flex-1 sm:flex-none">Saída de referência
              <select className="field select" value={city} onChange={(event) => {
                const selected = regions.find((region) => region === event.target.value)
                if (selected) { cancelAnalysis(); setCity(selected) }
              }}>{regions.map((region) => <option key={region}>{region}</option>)}</select>
            </label>
            <label className="form-label flex-1 sm:flex-none">Veículo
              <select className="field select" value={vehicle} onChange={(event) => { cancelAnalysis(); setVehicle(event.target.value); setPinId(undefined) }}>
                <option value="all">Todos</option>
                {deliveryVehicles.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="form-label flex-1 sm:flex-none">Tempo de alcance
              <select className="field select" value={minutes} onChange={(event) => { cancelAnalysis(); setMinutes(Number(event.target.value)) }}>
                {[15, 30, 45, 60].map((value) => <option key={value} value={value}>{value} min</option>)}
              </select>
            </label>
            <button type="button" className="button button-primary disabled:opacity-50" disabled={pending === key} onClick={calculate}>
              <Route size={16} aria-hidden="true" /> {pending === key ? 'Calculando…' : 'Calcular alcance e trajetos'}
            </button>
          </div>
        )}
      </section>

      {token && <>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <section className="panel min-w-0 overflow-hidden" aria-label="Mapa das três cidades">
            <MapCanvas key={token} token={token} city={city} deliveries={visible} area={result?.area ?? blankArea} onPick={assigning ? placePin : undefined} />
            <div className="grid gap-3 border-t border-line p-4">
              {result?.area && <p className="flex items-center gap-2 text-sm"><span className="size-3 rounded bg-indigo-500" aria-hidden="true" /> Alcance estimado em {minutes} min saindo de {city}.</p>}
              <label className="form-label">
                <span className="flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" /> Definir ponto de uma entrega</span>
                <select className="field select" value={pinId ?? ''} onChange={(event) => {
                  setNotice('')
                  setPinId(event.target.value ? Number(event.target.value) : undefined)
                }}>
                  <option value="">Selecione uma entrega</option>
                  {visible.map((item) => <option value={item.id} key={item.id}>DAV {item.dav} · {item.customer} · {item.region}{item.coordinates ? ' · Com ponto' : ''}</option>)}
                </select>
              </label>
              {assigning && <p className="text-sm font-semibold text-brand-800">Clique no mapa para salvar o ponto do DAV {assigning.dav}.</p>}
              {notice && <p className="text-sm font-semibold text-brand-800" role="status">{notice}</p>}
            </div>
          </section>
          <section className="panel min-w-0 overflow-hidden" aria-labelledby="map-travel-title">
            <header className="group-header bg-brand-50 text-brand-800">
              <h2 id="map-travel-title"><Route size={17} aria-hidden="true" /> Tempo e distância por entrega</h2>
            </header>
            <div className="grid gap-2 p-4 text-sm">
              <p className="text-slate-600">O cálculo inclui entregas separadas ou em rota com ponto no mapa. Strada e Moto usam a mesma estimativa viária do Mapbox.</p>
              {activeStops.length > pinnedStops.length && <p>{activeStops.length - pinnedStops.length} entrega(s) em aberto precisam de um ponto no mapa.</p>}
              {!pinnedStops.length && <p>Nenhuma entrega em aberto com ponto para o veículo selecionado.</p>}
              {pending === key && <p role="status">Consultando o Mapbox…</p>}
              {result?.errors.map((error) => <p className="form-error" key={error} role="alert">{error}</p>)}
            </div>
            {!!result?.travel.length && (
              <ul className="divide-y divide-line border-t border-line">
                {result.travel.map((estimate) => {
                  const item = deliveries.find(({ id }) => id === estimate.id)
                  if (!item) return null
                  return <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                    <div><strong>DAV {item.dav}</strong><p className="text-slate-600">{item.region} · {item.vehicle ?? 'Veículo a definir'}</p></div>
                    <strong className="tabular-nums">{estimate.seconds === null || estimate.meters === null ? 'Sem trajeto viário' : `${Math.ceil(estimate.seconds / 60)} min · ${km.format(estimate.meters / 1000)} km`}</strong>
                  </li>
                })}
              </ul>
            )}
          </section>
        </div>
      </>}
    </div>
  )
}

function MapCanvas({ token, city, deliveries, area, onPick }: {
  token: string; city: (typeof regions)[number]; deliveries: Delivery[]; area: ReachableArea; onPick?: (point: Coordinates) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const pick = useRef(onPick)
  const [map, setMap] = useState<mapboxgl.Map>()
  const [error, setError] = useState('')

  useEffect(() => { pick.current = onPick }, [onPick])

  useEffect(() => {
    const target = container.current
    if (!target) return
    if (!mapboxgl.supported()) {
      setError('Este navegador precisa de WebGL 2 para abrir o mapa.')
      return
    }
    const bounds = new mapboxgl.LngLatBounds()
    regions.forEach((region) => bounds.extend(deliveryCenters[region]))
    let instance: mapboxgl.Map
    try {
      instance = new mapboxgl.Map({
        container: target, accessToken: token, style: 'mapbox://styles/mapbox/streets-v12',
        bounds, fitBoundsOptions: { padding: 52 }, maxZoom: 19,
      })
    } catch {
      setError('O navegador não conseguiu iniciar o mapa.')
      return
    }
    instance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')
    instance.on('error', (event) => {
      const status = (event.error as Error & { status?: number }).status
      if (status === 401 || status === 403) {
        setError('O Mapbox recusou o acesso ao mapa. Confira o token e a permissão para este endereço.')
      } else if (!instance.isStyleLoaded()) {
        setError('O mapa não pôde carregar. Confira a conexão e tente atualizar a página.')
      }
    })
    instance.once('load', () => {
      setError('')
      instance.addSource('delivery-reach', { type: 'geojson', data: blankArea })
      instance.addLayer({ id: 'delivery-reach-fill', type: 'fill', source: 'delivery-reach', paint: { 'fill-color': '#4f46e5', 'fill-opacity': 0.2 } })
      instance.addLayer({ id: 'delivery-reach-outline', type: 'line', source: 'delivery-reach', paint: { 'line-color': '#3730a3', 'line-width': 2 } })
      setMap(instance)
    })
    instance.on('click', ({ lngLat }) => pick.current?.([Number(lngLat.lng.toFixed(6)), Number(lngLat.lat.toFixed(6))]))
    return () => { instance.remove() }
  }, [token])

  useEffect(() => {
    if (!map) return
    (map.getSource('delivery-reach') as GeoJSONSource).setData(area)
  }, [map, area])

  useEffect(() => {
    if (!map) return
    const markers = regions.map((region) => {
      const element = document.createElement('span')
      element.className = 'delivery-map-city'
      element.textContent = region.split(' - ')[0]
      if (city === region) element.dataset.origin = 'true'
      return new mapboxgl.Marker({ element, anchor: 'bottom' }).setLngLat(deliveryCenters[region]).addTo(map)
    })
    for (const delivery of deliveries) {
      if (!delivery.coordinates) continue
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'delivery-map-pin'
      button.dataset.vehicle = delivery.vehicle ?? ''
      button.textContent = delivery.vehicle === 'Strada' ? 'S' : delivery.vehicle === 'Moto' ? 'M' : '•'
      button.setAttribute('aria-label', `DAV ${delivery.dav} · ${delivery.vehicle ?? 'Veículo a definir'}`)
      const detail = document.createElement('div')
      detail.className = 'delivery-map-popup'
      const title = document.createElement('strong')
      title.textContent = `DAV ${delivery.dav} · ${delivery.customer}`
      const address = document.createElement('p')
      address.textContent = delivery.address
      const status = document.createElement('p')
      status.textContent = `${delivery.status} · ${delivery.vehicle ?? 'Veículo a definir'}`
      detail.append(title, address, status)
      const popup = new mapboxgl.Popup({ offset: 18 }).setDOMContent(detail)
      markers.push(new mapboxgl.Marker({ element: button }).setLngLat(delivery.coordinates).setPopup(popup).addTo(map))
    }
    return () => { markers.forEach((marker) => marker.remove()) }
  }, [map, city, deliveries])

  return (
    <div className="relative">
      <div ref={container} className={`delivery-map-canvas ${onPick ? 'delivery-map-picking' : ''}`} aria-label="Mapa Mapbox de Cascavel, Pindoretama e Beberibe" />
      {error && <p className="form-error absolute top-3 right-13 left-3 z-1" role="alert">{error}</p>}
      {!map && !error && <p className="absolute top-3 left-3 text-sm text-slate-600" role="status">Carregando o mapa…</p>}
      {map && <span className="delivery-map-legend"><LocateFixed size={14} aria-hidden="true" /> Saída · S Strada · M Moto</span>}
    </div>
  )
}
