import { receitas, receitasBalcao } from './receitas'
import catalogo from './catalogo.json'

function volume(texto: string) {
  const partes = /^(\d+(?:[.,]\d+)?)\s*(ml|l)$/i.exec(texto.trim())
  if (!partes) return NaN
  return Number(partes[1].replace(',', '.')) * (partes[2].toLowerCase() === 'l' ? 1000 : 1)
}

const normalizar = (valor: string) => valor.trim().toLocaleLowerCase('pt-BR')

export function consultar(url: URL) {
  if (url.pathname === '/api/tintometria/receitas') {
    const lista = url.searchParams.get('balcao') === '1' ? receitasBalcao : receitas
    return { status: 200, dados: lista.map(({ id, marca, linha, cor, base, embalagem }) => ({ id, marca, linha, cor, base, embalagem })) }
  }
  if (url.pathname !== '/api/tintometria/orcamento') return { status: 404, dados: { erro: 'Rota desconhecida.' } }
  const chave = url.searchParams.get('receita')
  const marca = normalizar(url.searchParams.get('marca') ?? '')
  const cor = normalizar(url.searchParams.get('cor') ?? '')
  const tamanho = volume(url.searchParams.get('tamanho') ?? '')
  const linha = normalizar(url.searchParams.get('linha') ?? '')
  const candidatas = receitas.filter(item => chave ? item.id === chave :
    (!linha || normalizar(item.linha) === linha) && normalizar(item.marca) === marca && normalizar(item.cor) === cor && volume(item.embalagem) === tamanho)
  if (candidatas.length > 1) return { status: 400, dados: { erro: 'Informe a linha da tinta.' } }
  const receita = candidatas[0]
  if (!receita) return { status: 404, dados: { erro: 'Receita não encontrada para essa marca, cor e tamanho.' } }
  const quantidade = Number(url.searchParams.get('quantidade'))
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 999) {
    return { status: 400, dados: { erro: 'Informe entre 1 e 999 latas.' } }
  }
  const custos: Record<string, number> = catalogo.pigmentosCentavosPorMl
  const pigmentos = Object.entries(receita.pigmentosMl).map(([nome, ml]) => ({
    nome, mlPorLata: ml, mlTotal: ml * quantidade, centavosPorMl: custos[nome],
    custoPorLata: Math.round(ml * custos[nome])
  }))
  const baseCentavos = receita.baseCentavos
  const custo = baseCentavos + pigmentos.reduce((soma, item) => soma + item.custoPorLata, 0)
  const unitario = Math.round(custo * (100 + catalogo.markupPercentual) / 100)
  return { status: 200, dados: { receita: receita.id, quantidade, baseCentavos, pigmentos, markup: catalogo.markupPercentual,
    base: receita.base.split('-')[0], basesTotal: baseCentavos * quantidade,
    pigmentosTotal: (custo - baseCentavos) * quantidade,
    mlTotal: pigmentos.reduce((soma, p) => soma + p.mlTotal, 0),
    unitario, total: unitario * quantidade } }
}

