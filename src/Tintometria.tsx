import { useEffect, useState } from 'react'
import { Boxes, ChevronDown, Layers, PaintBucket, Palette } from 'lucide-react'
import './tintometria.css'
import { BuscaCor } from './BuscaCor'
import { paintCatalog, tintometryBrands } from './paintCatalog'

import { dinheiro } from './pedidos'
import type { Mistura, Receita, Resultado, Pedido } from './pedidos'
import { SeletorPedido } from './Orcamentos'
type Campo = 'marca' | 'linha' | 'cor' | 'embalagem'
const campos: [Campo, string][] = [['marca', 'Marca'], ['linha', 'Base / linha'], ['cor', 'Cor'], ['embalagem', 'Tamanho']]
const icones = { marca: Boxes, linha: Layers, cor: Palette, embalagem: PaintBucket }
const ml = (n: number) => n.toLocaleString('pt-BR') + ' ml'

async function ler<T>(url: string, signal: AbortSignal): Promise<T> {
  if (import.meta.env.MODE === 'pages') {
    const { consultar } = await import('../simulador-tintometrico/consulta')
    signal.throwIfAborted()
    const { status, dados } = consultar(new URL('/api/tintometria/' + url, window.location.origin))
    if (status !== 200) throw Error('Falha ao consultar o simulador.')
    return dados as T
  }
  const resposta = await fetch('/api/tintometria/' + url, { signal })
  if (!resposta.ok) throw Error('Falha ao consultar o simulador.')
  return resposta.json()
}

function PrecoVenda({ cotacao, valor, alterarValor, editando, habilitado, salvar }: {
  cotacao: Resultado, valor: string, alterarValor: (valor: string) => void, editando: boolean, habilitado: boolean, salvar: (preco: number) => void
}) {
  const valido = /^\d{1,8}([.,]\d{1,2})?$/.test(valor.trim())
  const centavos = Math.round(Number(valor.trim().replace(',', '.')) * 100)
  return <div className="mt-4 grid gap-3">
    <label className="form-label">Preço de venda por lata (R$)
      <input className="field" inputMode="decimal" value={valor} aria-invalid={!valido} onChange={e => alterarValor(e.target.value)}/>
    </label>
    {valido ? <div className="flex justify-between gap-2">Total no pedido <strong>{dinheiro(centavos * cotacao.quantidade)}</strong></div>
      : <p role="alert">Informe o preço por lata com até duas casas decimais.</p>}
    <button className="button button-primary disabled:opacity-50" disabled={!habilitado || !valido} onClick={() => salvar(centavos)}>
      {editando ? 'Salvar edição' : 'Adicionar ao pedido +'}
    </button>
  </div>
}

export function Tintometria({ pedidos, pedido, edicao, selecionar, novo, salvar, cancelar }: {
  pedidos: Pedido[], pedido?: Pedido, edicao?: Mistura, selecionar: (id: number) => void, novo: () => void,
  salvar: (receita: Receita, cotacao: Resultado, preco: number) => void, cancelar: () => void
}) {
  const [catalogo, setCatalogo] = useState<Receita[] | null>(null)
  const [escolhas, escolher] = useState<Partial<Record<Campo,string>>>(edicao?.receita ?? {})
  const [quantidade, alterar] = useState(String(edicao?.cotacao.quantidade ?? 1))
  const [precoDigitado, ajustarPreco] = useState<{ receita: string, valor: string }>()
  const [resultado, mostrar] = useState<Resultado | null>(null)
  const [erro, avisar] = useState('')
  const [tentativa, repetir] = useState(0)
  useEffect(() => {
    const controle = new AbortController()
    avisar('')
    ler<Receita[]>('receitas?balcao=1', controle.signal).then(lista => {
      if (!controle.signal.aborted) setCatalogo(lista)
    }).catch(() => { if (!controle.signal.aborted) avisar('Falha ao carregar o catálogo.') })
    return () => controle.abort()
  }, [tentativa])

  const marcaEscolhida = escolhas.marca
  const marcasComReceita = [...new Set((catalogo ?? []).map((item) => item.marca))]
  const marcas = [...new Set([...marcasComReceita.slice(0, 1), ...tintometryBrands, ...marcasComReceita])]
  const marca = marcaEscolhida && marcas.includes(marcaEscolhida) ? marcaEscolhida : marcas[0]
  const marcaPrincipal = tintometryBrands.find((nome) => nome === marca)
  let disponiveis = catalogo ?? []
  const listas = campos.map(([campo, label]) => {
    const opcoesReceitas = disponiveis.map(r => r[campo])
    const opcoes = campo === 'marca' ? marcas : [...new Set([
      ...opcoesReceitas,
      ...(campo === 'linha' && marcaPrincipal ? paintCatalog[marcaPrincipal] : []),
    ])]
    const anterior = escolhas[campo]
    const valor = anterior && opcoes.includes(anterior) ? anterior : opcoes[0] ?? ''
    disponiveis = disponiveis.filter(r => r[campo] === valor)
    return { campo, label, opcoes, valor }
  })
  const receita = disponiveis[0]
  const id = receita?.id
  const q = Number(quantidade)
  const valida = Number.isInteger(q) && q >= 1 && q <= 999
  useEffect(() => {
    if (!id || !valida) return
    const controle = new AbortController()
    avisar('')
    const parametros = new URLSearchParams({receita: id, quantidade: String(q)})
    ler<Resultado>('orcamento?' + parametros, controle.signal).then(dados => {
      if (!controle.signal.aborted) mostrar(dados)
    }).catch(() => { if (!controle.signal.aborted) avisar('Falha ao carregar o orçamento.') })
    return () => controle.abort()
  }, [id, q, valida, tentativa])
  const atual = resultado && resultado.receita === id && resultado.quantidade === q && valida ? resultado : null
  return <div className="tinta"><div className="tinta-layout">
    <section className="panel tinta-form"><h2>{edicao ? 'Editar mistura · Pedido #' + pedido?.id : 'Consulta de balcão'}</h2>
      {edicao && <button className="button button-secondary mb-3" onClick={cancelar}>Cancelar edição</button>}<div className="tinta-campos">
      {listas.map(({campo, label, opcoes, valor}) => {
        if (campo === 'cor') return <BuscaCor key={campo} cores={opcoes} valor={valor}
          selecionar={cor => escolher({...escolhas, cor})} />
        const Icone = icones[campo]
        return <label key={campo}>{label}
          <span className="tinta-seletor">
            <Icone className="tinta-icone" size={17} aria-hidden="true" />
            <select className="field" value={valor} disabled={!opcoes.length} onChange={e => escolher({...escolhas, [campo]: e.target.value})}>
              {!opcoes.length && <option value="">Indisponível</option>}
              {opcoes.map(opcao => <option key={opcao}>{opcao}</option>)}
            </select>
            <ChevronDown className="tinta-seta" size={16} aria-hidden="true" />
          </span>
        </label>
      })}
      <label>Quantidade de latas<input className="field" type="number" value={quantidade} min="1" max="999" onChange={e => alterar(e.target.value)}/></label>
    </div></section>
    <article className="panel tinta-receita" aria-live="polite"><h2>Receita da mistura</h2>
      {erro ? <div role="alert">{erro} <button className="button button-secondary" onClick={() => repetir(t => t+1)}>Tentar novamente</button></div>
        : catalogo === null ? <p>Carregando catálogo…</p>
        : !receita ? <p>Linha cadastrada como referência. Ainda não há fórmula nem preço disponíveis para orçamento.</p>
        : !valida ? <p>Informe de 1 a 999 latas.</p> : !atual ? <p>Consultando…</p> : <>
          <p className="mb-3 text-sm">Receita e preços de demonstração.</p>
          <h3>{receita.cor} <small>· {receita.marca} {receita.linha}</small></h3>
          <p>{q} × {receita.embalagem} · Base {atual.base}</p>
          <table><thead><tr><th>Pigmento</th><th>Por base</th><th>No pedido</th></tr></thead>
          <tbody>{atual.pigmentos.map(p => <tr key={p.nome}><td>{p.nome}</td><td>{ml(p.mlPorLata)}</td><td>{ml(p.mlTotal)}</td></tr>)}</tbody></table>
          <dl><div><dt>Volume total de pigmentos</dt><dd>{ml(atual.mlTotal)}</dd></div>
          <div><dt>Bases · {q} × {dinheiro(atual.baseCentavos)}</dt><dd>{dinheiro(atual.basesTotal)}</dd></div>
          <div><dt>Custo dos pigmentos</dt><dd>{dinheiro(atual.pigmentosTotal)}</dd></div>
          <div><dt>Preço por lata com acréscimo de {atual.markup}%</dt><dd>{dinheiro(atual.unitario)}</dd></div></dl>
          <footer>Total do orçamento <strong>{dinheiro(atual.total)}</strong></footer>
          <div className="mt-5 border-t border-line pt-4">
            {!edicao && <SeletorPedido pedidos={pedidos.filter(p => !p.fechado)} pedido={pedido} selecionar={selecionar} novo={novo}/>}
            <PrecoVenda cotacao={atual} alterarValor={valor => ajustarPreco({receita: receita.id, valor})}
              valor={precoDigitado?.receita === receita.id ? precoDigitado.valor :
                ((edicao?.receita.id === receita.id ? edicao.precoUnitario : atual.unitario) / 100).toFixed(2).replace('.', ',')}
              habilitado={!!pedido && !pedido.fechado} editando={!!edicao} salvar={preco => salvar(receita, atual, preco)} />
          </div>
        </>}
    </article></div></div>
}

