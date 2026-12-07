export const paintCatalog = {
  Coral: [
    'Decora Matte', 'Decora Seda', 'Decora Diamante', 'Super Lavável', 'Rende Muito',
    'Coralar Brilho e Proteção', 'Proteção Sol & Chuva Pintura Impermeabilizante', 'Renova',
  ],
  Fortex: ['Fortex Acrílica Premium', 'Fortmais', 'Tinta Emborrachada', 'Fortcryl'],
  Hidracor: ['Extralatex Rende Muito', 'Extralatex Semibrilho', 'Rend Mais', 'Hgesso'],
  Hidrotintas: ['Brilho e Cor', 'Demais', 'Pisos e Paredes'],
  Iquine: [
    'Semibrilho Super Lavável', 'Seda Super Lavável', 'Fachada Emborrachada',
    'Sela & Pinta', 'Limpa Fácil', 'Diatex Pinta Mais',
  ],
  Sbras: ['Acrílico Fosco Econômico', 'Cimentados e Pisos', 'Acrílico Fosco Standard'],
  Suvinil: [
    'Toque Fosco', 'Toque Fosco Completo', 'Toque de Seda', 'Toque Brilho', 'Rende & Cobre Muito',
    'Fachada Protegida Super Cobertura', 'Fachada Protegida Emborrachada',
  ],
} as const

export type PaintBrand = keyof typeof paintCatalog
export const brands = Object.keys(paintCatalog) as PaintBrand[]
export const tintometryBrands = ['Iquine', 'Coral', 'Suvinil'] as const
