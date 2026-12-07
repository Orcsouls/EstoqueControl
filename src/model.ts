import { brands, paintCatalog } from './paintCatalog'
import type { PaintBrand } from './paintCatalog'

export { brands } from './paintCatalog'
export const regions = ['Aldeota e entorno', 'Meireles e entorno', 'Centro'] as const

export type Product = {
  id: string
  brand: PaintBrand
  name: string
  size: string | null
  physical: number | null
  provision: number | null
  minimum: number | null
  zeroSince?: string
}

export type DeliveryDraft = {
  customer: string
  dav: string
  address: string
  time: string
  region: string
  notes: string
}

export type Delivery = DeliveryDraft & { id: number; legacyDate?: string; legacyStatus?: string }
export type Store = { products: Product[]; deliveries: Delivery[]; pedidos: import('./pedidos').Pedido[]; ultimoPedidoId?: number }
export type StockStatus = 'zero' | 'low' | 'minimum' | 'ok' | 'unreported'

const legacyKey = 'sao-paulo-tintas:operacoes:v1'
export const storeKey = 'sao-paulo-tintas:operacoes:v2'

const olderCustomers: Record<string, string> = {
  '1042': 'Marina Costa', '1043': 'Pedro Lima', '1044': 'Ana Martins',
  '1045': 'Rafael Alves', '1046': 'Camila Moura', '1047': 'Lucas Ribeiro',
}

type LegacyStore = {
  products: (Omit<Product, 'physical' | 'provision'> & { stock: number })[]
  deliveries: {
    id: number; order: string; address: string; neighborhood: string;
    city: string; window: string; date: string; status: string
  }[]
}

function calendarDate(date: Date, offset = 0) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + offset)).toISOString().slice(0, 10)
}

export function daysWithoutStock(product: Product, today = new Date()) {
  if (product.physical !== 0 || !product.zeroSince) return null
  const days = (Date.parse(calendarDate(today)) - Date.parse(product.zeroSince)) / 86400000
  return Number.isFinite(days) ? Math.max(0, days) : null
}

export function deficit(product: Product) {
  if (product.minimum === null || product.physical === null) return 0
  return Math.max(0, product.minimum - product.physical)
}

export function stockStatus(product: Product): StockStatus {
  if (product.physical === 0) return 'zero'
  if (product.physical === null || product.minimum === null) return 'unreported'
  if (deficit(product) > 0) return 'low'
  return product.physical === product.minimum ? 'minimum' : 'ok'
}

export function scheduleOrder(item: Delivery) {
  const parts = /^(\d{1,2})(?:[:h](\d{2}))?/.exec(item.time)
  return parts ? Number(parts[1]) * 60 + Number(parts[2] ?? 0) : Infinity
}

export function nextId(deliveries: Delivery[]) {
  return deliveries.reduce((greatest, item) => Math.max(greatest, item.id), 0) + 1
}

function seedStore(today: Date): Store {
  return {
    pedidos: [],
    products: [
      { id: 'coral-base', brand: 'Coral', name: 'Base profunda', size: '3,6 L', physical: 0, provision: 0, minimum: 5, zeroSince: calendarDate(today, -7) },
      { id: 'iquine-base', brand: 'Iquine', name: 'Base pastel', size: '3,6 L', physical: 0, provision: 0, minimum: 4, zeroSince: calendarDate(today, -3) },
      { id: 'suvinil-selador', brand: 'Suvinil', name: 'Selador acrílico', size: '18 L', physical: 2, provision: 1, minimum: 6 },
      { id: 'coral-fosco', brand: 'Coral', name: 'Acrílico fosco branco', size: '18 L', physical: 3, provision: 2, minimum: 5 },
      { id: 'iquine-esmalte', brand: 'Iquine', name: 'Esmalte branco', size: '900 mL', physical: 4, provision: 3, minimum: 4 },
      { id: 'suvinil-massa', brand: 'Suvinil', name: 'Massa corrida', size: '25 kg', physical: 12, provision: 10, minimum: 6 },
    ],
    deliveries: [
      { id: 1, customer: 'Marina Costa', dav: '1042', address: 'Av. Santos Dumont, 2200', time: '09:30', region: regions[0], notes: 'Entregar na portaria.' },
      { id: 2, customer: 'Ana Martins', dav: '1046', address: 'Rua Barbosa de Freitas, 1100', time: '10:45', region: regions[0], notes: '' },
      { id: 3, customer: 'Pedro Lima', dav: '1078', address: 'Rua Canuto de Aguiar, 800', time: '14:00', region: regions[1], notes: 'Ligar antes de chegar.' },
    ],
  }
}

function migrate(legacy: LegacyStore): Store {
  const regionNames: Record<string, string> = { Aldeota: regions[0], Meireles: regions[1] }
  return {
    pedidos: [],
    products: legacy.products.map(({ stock, ...product }) => ({ ...product, physical: stock, provision: null })),
    deliveries: legacy.deliveries.map(({ id, order, address, neighborhood, city, window, date, status }) => ({
      id, customer: olderCustomers[order] ?? 'Cliente não informado', dav: order,
      address: [address, neighborhood, city].filter(Boolean).join(', '),
      time: window, region: city === 'Fortaleza, CE' ? (regionNames[neighborhood] ?? neighborhood) : `${neighborhood}, ${city}`,
      notes: '', legacyDate: date, legacyStatus: status,
    })),
  }
}

function withCatalog(store: Store): Store {
  const known = new Set(store.products.map(({ id }) => id))
  const references = brands.flatMap((brand) => paintCatalog[brand].map((name): Product => ({
    id: `catalogo:${brand}:${name}`,
    brand,
    name,
    size: null,
    physical: null,
    provision: null,
    minimum: null,
  })))
  return { ...store, products: [...store.products, ...references.filter(({ id }) => !known.has(id))] }
}

export function readStore(): Store {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) ?? 'null') as Store | null
    if (Array.isArray(saved?.products) && Array.isArray(saved.deliveries)) {
      return withCatalog({ ...saved, pedidos: Array.isArray(saved.pedidos) ? saved.pedidos : [] })
    }
    const legacy = JSON.parse(localStorage.getItem(legacyKey) ?? 'null') as LegacyStore | null
    if (Array.isArray(legacy?.products) && Array.isArray(legacy.deliveries)) return withCatalog(migrate(legacy))
  } catch {
    // The demo can run without browser storage.
  }
  return withCatalog(seedStore(new Date()))
}
