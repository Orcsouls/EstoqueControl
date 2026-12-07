import demonstracao from './balcao.json'
import catalogo from './catalogo.json'

const embalagens = [
  { nome: '800 ml', escala: 1 },
  { nome: '3,2 L', escala: 4 },
  { nome: '16 L', escala: 20 },
]

export const receitasBalcao = demonstracao.linhas.flatMap(({ marca, linha, preco800 }) =>
  demonstracao.cores.flatMap(({ cor, pigmentosMl }) => embalagens.map(({ nome, escala }) => {
    const pigmentos = Object.entries(pigmentosMl) as [string, number][]
    const intensa = pigmentos.reduce((soma, [, ml]) => soma + ml, 0) > 10
    return {
      id: [marca, linha, cor, nome].join('|'), marca, linha, cor, embalagem: nome,
      base: intensa ? 'B' : 'A', baseCentavos: (preco800 + (intensa ? 150 : 0)) * escala,
      pigmentosMl: Object.fromEntries(pigmentos.map(([pigmento, ml]) => [pigmento, ml * escala])),
    }
  }))
)

const bases: Record<string, number> = catalogo.basesCentavos
export const receitas = [...receitasBalcao, ...catalogo.receitas.map(r => ({
  ...r, linha: 'Demonstração', baseCentavos: bases[r.base]
}))]

