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
    ['Pisos e Paredes', /PISOS [E&] PAREDES/], ['Cores e Paredes', /CORES E PAREDES/],
    ['Mega-Piso', /MEGA[- ]PISO/], ['Ambients', /AMBIENTS/],
  ],
  Fortex: [
    ['Fortmais', /FORTMAIS/], ['Fortcryl', /FORTCRYL/],
    ['Tinta Emborrachada', /TINTA EMBORRACHADA/], ['Tinta Premium', /TINTA PREMIUM/],
  ],
  Sbras: [
    ['Cimentados e Pisos', /CIMENTADOS E PISOS/], ['Spro', /SPRO ACRIL FOSCO ECON/],
    ['Acrílico Fosco Econômico', /ACRIL FOSCO ECO\w*/],
    ['Acrílico Fosco Standard', /ACRIL FOSCO STAND\w*/],
  ],
  Hidracor: [
    ['Extralatex Semibrilho', /EXTRALATEX SB/], ['Extralatex Rende Muito', /EXTRALATEX(?: RM)?/],
    ['Rend Mais', /REND ?MAIS/], ['Hgesso', /H ?GESSO/], ['Hpiso', /HPISO/], ['Hidramais', /HIDRAMAIS/],
  ],
  Hipercor: [
    ['Hiper D+', /HIPER D\+/], ['Hiperlar', /HIPERLAR/], ['Hipercor Standard', /HIPERCOR.*?STANDARD/],
  ],
}

export const stockBrands = Object.keys(rules)

export function normalizeSearch(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleUpperCase('pt-BR')
}

export function classifyStock(products: Product[]) {
  return products.flatMap(product => {
    const brand = stockBrands.find(name => name.toUpperCase() === product.brand.trim().toUpperCase())
    if (!brand) return []
    const name = product.name.trim().replace(/\s+/g, ' ')
    const normalized = normalizeSearch(name)
    const match = rules[brand].find(([, pattern]) => pattern.test(normalized))
    const line = match?.[0] ?? 'Outros produtos'
    const prefix = match?.[1].exec(normalized)
    const suffix = prefix ? name.slice(prefix.index + prefix[0].length) : ''
    const base = normalized.match(/\bBASE\s*\(?([A-Z]+[0-9]?(?:\/[A-Z])?)\)?\b/)
    const shade = suffix.replace(/\b\d+(?:[,.]\d+)?\s*(?:ML|LT|L|KG|G)?\b/gi, ' ')
      .replace(/\b(?:SB|INT\/EXT|INT|EXT|FOSCO|ACET|ACR|ECON|STANDARD|EX|NV|LOC|TINTING)\b/gi, ' ')
      .replace(/\[ESPECIAL\]|[.]/gi, ' ').replace(/\s+/g, ' ').replace(/[- ]+$/, '').trim()
      .replace(/^BCO\b/i, 'BRANCO')
    const color = !match || !shade || base ? name : shade
    const searchText = normalizeSearch([product.id, name, brand, line, color, product.size].join(' '))
    return [{ ...product, brand, line, color, searchText }]
  })
}
