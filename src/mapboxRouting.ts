import type { GeoJSONSourceSpecification } from 'mapbox-gl'
import type { Coordinates } from './model'

export type RouteFeatures = Extract<GeoJSONSourceSpecification['data'], { type: 'FeatureCollection' }>
export type PinnedStop = { id: number; coordinates: Coordinates }
export type TravelEstimate = { id: number; seconds: number | null; meters: number | null }
export type RouteLeg = { id: number; seconds: number; meters: number }
export type DeliveryRoute = {
  lines: Coordinates[][]
  legs: RouteLeg[]
  seconds: number
  meters: number
}

const api = 'https://api.mapbox.com'
// Mapbox's road-network profile serves as the estimate for both delivery vehicles.
const profile = 'mapbox/driving'
const maxStopsPerRequest = 24

async function request<T>(path: string, query: Record<string, string>, token: string, signal: AbortSignal): Promise<T> {
  const url = new URL(path, api)
  url.search = new URLSearchParams({ ...query, access_token: token }).toString()
  const response = await fetch(url, { signal })
  if (response.status === 401 || response.status === 403) {
    throw new Error('O Mapbox recusou o token. Confira o token público e a permissão para este endereço.')
  }
  if (response.status === 429) throw new Error('Limite de consultas do Mapbox atingido. Tente novamente mais tarde.')
  if (!response.ok) throw new Error('O Mapbox não conseguiu calcular o resultado para esses pontos.')
  return response.json() as Promise<T>
}

type DirectionsResponse = {
  code: string
  routes?: {
    geometry: { type: 'LineString'; coordinates: Coordinates[] }
    distance: number
    duration: number
    legs: { distance: number; duration: number }[]
  }[]
}

export async function fetchDeliveryRoute(origin: Coordinates, stops: PinnedStop[], token: string, signal: AbortSignal) {
  const route: DeliveryRoute = { lines: [], legs: [], seconds: 0, meters: 0 }
  let previousStop = origin
  for (let index = 0; index < stops.length; index += maxStopsPerRequest) {
    const batch = stops.slice(index, index + maxStopsPerRequest)
    const path = [previousStop, ...batch.map(({ coordinates }) => coordinates)].map((point) => point.join(',')).join(';')
    const result = await request<DirectionsResponse>(`/directions/v5/${profile}/${path}`, {
      geometries: 'geojson', overview: 'full', steps: 'false',
    }, token, signal)
    const part = result.routes?.[0]
    if (result.code !== 'Ok' || part?.geometry?.type !== 'LineString' || part.legs?.length !== batch.length) {
      throw new Error('O Mapbox não encontrou um percurso para todas as paradas dessa rota.')
    }
    route.lines.push(part.geometry.coordinates)
    route.legs.push(...part.legs.map(({ duration, distance }, position) => ({
      id: batch[position].id, seconds: duration, meters: distance,
    })))
    route.seconds += part.duration
    route.meters += part.distance
    previousStop = batch[batch.length - 1].coordinates
  }
  return route
}

type MatrixResponse = {
  code: string
  durations?: (number | null)[][]
  distances?: (number | null)[][]
}

export async function fetchTravelEstimates(origin: Coordinates, stops: PinnedStop[], token: string, signal: AbortSignal) {
  const estimates: TravelEstimate[] = []
  for (let index = 0; index < stops.length; index += maxStopsPerRequest) {
    const batch = stops.slice(index, index + maxStopsPerRequest)
    const coordinates = [origin, ...batch.map((stop) => stop.coordinates)].map((point) => point.join(',')).join(';')
    const destinations = batch.length === 1 ? '1;0' : batch.map((_, position) => position + 1).join(';')
    const result = await request<MatrixResponse>(`/directions-matrix/v1/${profile}/${coordinates}`, {
      sources: '0', destinations, annotations: 'duration,distance',
    }, token, signal)
    if (result.code !== 'Ok' || !result.durations?.[0] || !result.distances?.[0]) {
      throw new Error('O Mapbox não retornou os tempos e as distâncias para essas entregas.')
    }
    const [durations] = result.durations
    const [distances] = result.distances
    estimates.push(...batch.map(({ id }, position) => ({
      id, seconds: durations[position] ?? null, meters: distances[position] ?? null,
    })))
  }
  return estimates
}
