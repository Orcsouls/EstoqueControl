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

function seedStore(): Store {
  return {
    pedidos: [],
    products: [],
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

const retiredExamples = new Set(['coral-base', 'iquine-base', 'suvinil-selador', 'coral-fosco', 'iquine-esmalte', 'suvinil-massa'])
const demoBalances = [
  { physical: 0, provision: 0, minimum: 5, zeroAge: 7 },
  { physical: 2, provision: 1, minimum: 6, zeroAge: 0 },
  { physical: 4, provision: 3, minimum: 4, zeroAge: 0 },
  { physical: 12, provision: 10, minimum: 5, zeroAge: 0 },
  { physical: 8, provision: 6, minimum: 3, zeroAge: 0 },
  { physical: 0, provision: 0, minimum: 4, zeroAge: 3 },
]

function withCatalog(store: Store): Store {
  const today = new Date()
  const saved = new Map(store.products.filter(({ id }) => !retiredExamples.has(id)).map((product) => [product.id, product]))
  const references = brands.flatMap((brand) => paintCatalog[brand].map((name) => ({
    id: `catalogo:${brand}:${name}`,
    brand,
    name,
    size: null,
  })))
  references.forEach((reference, index) => {
    const existing = saved.get(reference.id)
    if (existing && existing.physical !== null) return
    const { physical, provision, minimum, zeroAge } = demoBalances[index % demoBalances.length]
    saved.set(reference.id, {
      ...reference, ...existing, physical, provision: existing?.provision ?? provision,
      minimum: existing?.minimum ?? minimum,
      zeroSince: physical === 0 ? calendarDate(today, -zeroAge) : undefined,
    })
  })
  return { ...store, products: [...saved.values()] }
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
  return withCatalog(seedStore())
}
