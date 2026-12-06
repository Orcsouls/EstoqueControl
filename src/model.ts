export const brands = ['Iquine', 'Coral', 'Suvinil'] as const
export type Brand = (typeof brands)[number]

type Product = {
  id: string
  brand: Brand
  name: string
  size: string
  stock: number
  minimum: number
}

export type Reservation = {
  id: number
  order: string
  productId: string
  quantity: number
  released: boolean
}

export const deliveryStatuses = ['Agendada', 'Saiu para entrega', 'Entregue', 'Reagendar'] as const
export type DeliveryStatus = (typeof deliveryStatuses)[number]

export type Delivery = {
  id: number
  order: string
  date: string
  neighborhood: string
  city: string
  address: string
  window: string
  status: DeliveryStatus
}

export type Store = {
  products: Product[]
  reservations: Reservation[]
  deliveries: Delivery[]
}

export const orders: Record<string, string> = {
  '1042': 'Marina Costa',
  '1043': 'Pedro Lima',
  '1044': 'Ana Martins',
  '1045': 'Rafael Alves',
  '1046': 'Camila Moura',
  '1047': 'Lucas Ribeiro',
}

export function localDate(date = new Date()) {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function showDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}

export function seedStore(date: string): Store {
  return {
    products: [
      { id: 'coral-base', brand: 'Coral', name: 'Base profunda', size: '3,6 L', stock: 2, minimum: 3 },
      { id: 'iquine-base', brand: 'Iquine', name: 'Base pastel', size: '3,6 L', stock: 5, minimum: 4 },
      { id: 'suvinil-selador', brand: 'Suvinil', name: 'Selador acrílico', size: '18 L', stock: 4, minimum: 4 },
      { id: 'iquine-esmalte', brand: 'Iquine', name: 'Esmalte branco', size: '900 mL', stock: 9, minimum: 4 },
      { id: 'coral-fosco', brand: 'Coral', name: 'Acrílico fosco branco', size: '18 L', stock: 12, minimum: 5 },
      { id: 'suvinil-massa', brand: 'Suvinil', name: 'Massa corrida', size: '25 kg', stock: 16, minimum: 6 },
    ],
    reservations: [
      { id: 1, order: '1042', productId: 'iquine-base', quantity: 3, released: false },
      { id: 2, order: '1043', productId: 'coral-base', quantity: 2, released: false },
    ],
    deliveries: [
      { id: 1, order: '1042', date, neighborhood: 'Aldeota', city: 'Fortaleza, CE', address: 'Av. Santos Dumont, 2200', window: '09h–11h', status: 'Agendada' },
      { id: 2, order: '1043', date, neighborhood: 'Aldeota', city: 'Fortaleza, CE', address: 'Rua Barbosa de Freitas, 1100', window: '10h–12h', status: 'Saiu para entrega' },
      { id: 3, order: '1044', date, neighborhood: 'Meireles', city: 'Fortaleza, CE', address: 'Av. Beira Mar, 2500', window: '13h–15h', status: 'Agendada' },
      { id: 4, order: '1045', date, neighborhood: 'Meireles', city: 'Fortaleza, CE', address: 'Rua Canuto de Aguiar, 800', window: '14h–16h', status: 'Entregue' },
    ],
  }
}

export function stockBalances(store: Store) {
  const committed = new Map<string, number>()
  for (const { productId, quantity, released } of store.reservations) {
    if (!released) committed.set(productId, (committed.get(productId) ?? 0) + quantity)
  }
  return store.products.map((product) => {
    const reserved = committed.get(product.id) ?? 0
    const available = product.stock - reserved
    return { ...product, reserved, available, alert: available <= product.minimum }
  })
}

export type Balance = ReturnType<typeof stockBalances>[number]

export function nextId(records: { id: number }[]) {
  return records.reduce((largest, record) => Math.max(largest, record.id), 0) + 1
}

export function routeKey(neighborhood: string, city: string) {
  return JSON.stringify([neighborhood.toLocaleLowerCase('pt-BR'), city.toLocaleLowerCase('pt-BR')])
}

export function dayRoutes(deliveries: Delivery[]) {
  const groups = new Map<string, { key: string; neighborhood: string; city: string; stops: Delivery[] }>()
  for (const delivery of deliveries) {
    const { neighborhood, city } = delivery
    const key = routeKey(neighborhood, city)
    const route = groups.get(key)
    if (route) {
      route.stops.push(delivery)
    } else {
      groups.set(key, { key, neighborhood, city, stops: [delivery] })
    }
  }
  return [...groups.values()].sort((a, b) => a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'))
}

export function awaitingDelivery({ status }: Delivery) {
  return status === 'Agendada' || status === 'Saiu para entrega'
}

export function mapLinks(stops: Delivery[]) {
  const addresses = stops
    .filter(awaitingDelivery)
    .map(({ address, neighborhood, city }) => `${address}, ${neighborhood}, ${city}`)
  const links: string[] = []
  let offset = 0
  while (offset < addresses.length) {
    let end = Math.min(offset + 4, addresses.length)
    while (end > offset) {
      const params = new URLSearchParams({ api: '1', travelmode: 'driving', destination: addresses[end - 1] })
      if (end - offset > 1) params.set('waypoints', addresses.slice(offset, end - 1).join('|'))
      const link = `https://www.google.com/maps/dir/?${params}`
      if (link.length <= 2048 || end === offset + 1) {
        links.push(link)
        break
      }
      end--
    }
    offset = end
  }
  return links
}

export const storeKey = 'sao-paulo-tintas:operacoes:v1'

export function readStore(date: string): Store {
  try {
    const saved = localStorage.getItem(storeKey)
    if (saved) {
      const state = JSON.parse(saved) as Partial<Store> | null
      if (Array.isArray(state?.products) && Array.isArray(state.reservations) && Array.isArray(state.deliveries)) {
        return { products: state.products, reservations: state.reservations, deliveries: state.deliveries }
      }
    }
  } catch {
    // The demo can also run in browsers with storage disabled.
  }
  return seedStore(date)
}
