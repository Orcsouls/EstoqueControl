import type { GeoJSONSourceSpecification } from 'mapbox-gl'
import type { Coordinates } from './model'

export type ReachableArea = Extract<GeoJSONSourceSpecification['data'], { type: 'FeatureCollection' }>
export type PinnedStop = { id: number; coordinates: Coordinates }
export type TravelEstimate = { id: number; seconds: number | null; meters: number | null }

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

export async function fetchReachableArea(origin: Coordinates, minutes: number, token: string, signal: AbortSignal) {
  const area = await request<ReachableArea>(`/isochrone/v1/${profile}/${origin.join(',')}`, {
    contours_minutes: String(minutes), polygons: 'true',
  }, token, signal)
  if (area.type !== 'FeatureCollection' || !area.features.length) throw new Error('O Mapbox não retornou uma área de alcance.')
  return area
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
