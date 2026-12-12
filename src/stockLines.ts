import type { Product } from './model'

const rules: Record<string, [string, RegExp][]> = {
  Coral: [
    ['Decora Matte', /DECORA (?:FOSCO|MATTE)/], ['Decora Seda', /DECORA (?:SEDA|ACET\w*)/],
    ['Decora Diamante', /DECORA (?:SB|DIAMANTE)/], ['Rende Muito', /RENDE MUITO/],
    ['Super Lavável', /SUPER LAVAVEL/], ['Renova', /RENOVA/], ['Coralar', /CORALAR/],
    ['Sol & Chuva', /SOL (?:&|E) CHUVA/],
  ],
  Suvinil: [
    ['Toque Fosco Completo', /TOQUE FOSCO COMPLETO|FOSCO COMPLETO/],
    ['Toque Fosco', /TOQUE FOSCO/], ['Toque de Seda', /TOQUE (?:DE )?SEDA/],
    ['Toque Brilho', /TOQUE BRILHO/], ['Rende & Cobre Muito', /RENDE (?:& )?COBRE MUITO/],
    ['Fachada Protegida', /FACHADA PROTEGIDA/], ['Glasu', /GLASU/],
  ],
  Iquine: [
    ['Semibrilho Super Lavável', /(?:SB|SEMIBRILHO) SUPER LAV\w*/],
    ['Seda Super Lavável', /SEDA SUPER LAV\w*/], ['Fachada Emborrachada', /(?:F\.|FACHADA) EMBORRACHADA/],
    ['Sela & Pinta', /SELA [&E] PINTA/], ['Limpa Fácil', /LIMPA FACIL/],
    ['Diatex Pinta Mais', /DIATEX PINTA MAIS/], ['Dialine', /DIALINE/],
  ],
  Hidrotintas: [
    ['Demais', /\bDEMAIS\b/], ['Brilho e Cor', /BRILHO [E&] COR/],
    ['Pisos e Paredes', /PISOS [E&] PAREDES?/],
    ['Cores e Paredes · Ponta de estoque', /CORES [E&] PAREDES?/],
  ],
  Fortex: [
    ['Fortmais', /FORTMAIS/], ['Fortcryl', /FORTCRYL/],
    ['Tinta Emborrachada', /TINTA EMBORRACHADA/], ['Tinta Premium', /TINTA PREMIUM/],
    ['Esmalte Sintético', /ESMALTE SINT(?:ETICO)?\.?/],
    ['Esmalte à base de água', /ESMALTE B(?:ASE)?[ .'’]*AGUA/],
    ['Grafiatto', /GRAFIAT{1,2}O/],
    ['Textura Interna', /TEXTURA INTERNA/], ['Textura Fortex', /TEXTURA FORTEX/],
  ],
  Sbras: [
    ['Econômica', /ACRIL FOSCO ECO\w*/], ['Standard', /ACRIL FOSCO STAND\w*/],
  ],
  Hidracor: [
    ['Extralatex', /EXTRALATEX(?: RM| SB)?\b/], ['Rendmais', /REND ?MAIS/],
  ],
  Hipercor: [
    ['Hiper D+', /HIPER D\+/], ['Hiperlar', /HIPERLAR/],
  ],
}

export const stockBrands = Object.keys(rules)
const curatedBrands = new Set(['Hidrotintas', 'Fortex', 'Hidracor', 'Sbras', 'Hipercor'])

export function normalizeSearch(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleUpperCase('pt-BR')
}

function packageSize(size: string, name: string, line: string) {
  const pattern = /(\d+(?:[,.]\d+)?)\s*(ML|LT|L|KGS?|G)\b/i
  const match = size.match(pattern) ?? name.match(pattern)
    ?? (line === 'Rendmais' ? name.match(/\b(3[,.]6)\b/) : null)
  if (!match) return ''
  const amount = Number(match[1].replace(',', '.'))
  const unit = match[2]?.toUpperCase() ?? 'L'
  if (unit === 'KG' || unit === 'KGS' || unit === 'G')
    return amount.toLocaleString('pt-BR') + (unit === 'G' ? ' g' : ' kg')
  const liters = unit === 'ML' ? amount / 1000 : amount
  return liters < 1 ? (liters * 1000).toLocaleString('pt-BR') + ' ml' : liters.toLocaleString('pt-BR') + ' L'
}

export function classifyStock(products: Product[]) {
  return products.flatMap(product => {
    const brand = stockBrands.find(name => name.toUpperCase() === product.brand.trim().toUpperCase())
    if (!brand) return []
    const name = product.name.trim().replace(/\s+/g, ' ')
    const normalized = normalizeSearch(name)
    if (/\b(?:SPRO|AQUA[ -]?MAX|COLORANTES?|CORANTES?|ACOTONE|PIGMENTOS?)\b/.test(normalized)) return []
    if (brand !== 'Fortex' && /TEXTUR|GRAFIAT|GRAFI[T]+O\b/.test(normalized)) return []
    const match = rules[brand].find(([, pattern]) => pattern.test(normalized))
    if (!match && curatedBrands.has(brand)) return []
    const line = match?.[0] ?? 'Outros produtos'
    const inStock = product.physical !== null && product.physical > 0
    if (line.includes('Ponta de estoque') && !inStock) return []
    if (line === 'Extralatex' && !inStock && !/\bBASE\b/.test(normalized)) return []
    const volume = packageSize(product.size ?? '', name, line)
    if (line.startsWith('Esmalte ') && !['750 ml', '3 L'].includes(volume)) return []
    const prefix = match?.[1].exec(normalized)
    const suffix = prefix ? name.slice(prefix.index + prefix[0].length) : ''
    const base = normalized.match(/\bBASE\s*\(?([A-Z]+[0-9]?(?:\/[A-Z])?)\)?\b/)
    const shade = suffix.replace(/(\bEXT)(?=\d)/gi, '$1 ')
      .replace(/\b\d+(?:[,.]\d+)?\s*(?:ML|LT|L|KG|G)?\b/gi, ' ')
      .replace(/\b(?:BR|SB|INT\/EXT|INT|EXT|FOSCO|ACET|ACR|ECON|STANDARD|EX|NV|LOC|TINTING)\b/gi, ' ')
      .replace(/\[ESPECIAL\]|[.]/gi, ' ').replace(/\s+/g, ' ').replace(/[- ]+$/, '').trim()
      .replace(/^BCO\b/i, 'BRANCO')
    const color = !match || !shade || base ? name : shade
    const searchText = normalizeSearch([product.id, name, brand, line, color, product.size].join(' '))
    return [{ ...product, brand, line, color, searchText, volume }]
  })
}
