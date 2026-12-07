import { useEffect, useState } from 'react'
import { Boxes, ChevronDown, Layers, PaintBucket, Palette } from 'lucide-react'
import './tintometria.css'
import { BuscaCor } from './BuscaCor'

type Receita = { id: string, marca: string, linha: string, cor: string, embalagem: string }
type Campo = 'marca' | 'linha' | 'cor' | 'embalagem'
const campos: [Campo, string][] = [['marca', 'Marca'], ['linha', 'Base / linha'], ['cor', 'Cor'], ['embalagem', 'Tamanho']]
const icones = { marca: Boxes, linha: Layers, cor: Palette, embalagem: PaintBucket }
type Resultado = {
  receita: string, quantidade: number, base: string, baseCentavos: number, basesTotal: number,
  pigmentosTotal: number, markup: number, unitario: number, total: number, mlTotal: number,
  pigmentos: { nome: string, mlPorLata: number, mlTotal: number }[]
}
const dinheiro = (n: number) => (n / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})
const ml = (n: number) => n.toLocaleString('pt-BR') + ' ml'

async function ler<T>(url: string, signal: AbortSignal): Promise<T> {
  const resposta = await fetch('/api/tintometria/' + url, { signal })
  if (!resposta.ok) throw Error('Falha ao consultar o simulador.')
  return resposta.json()
}

export function Tintometria() {
  const [catalogo, setCatalogo] = useState<Receita[]>([])
  const [escolhas, escolher] = useState<Partial<Record<Campo,string>>>({})
  const [quantidade, alterar] = useState('1')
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

  let disponiveis = catalogo
  const listas = campos.map(([campo, label]) => {
    const opcoes = [...new Set(disponiveis.map(r => r[campo]))]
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
    <section className="panel tinta-form"><h2>Consulta de balcão</h2><div className="tinta-campos">
      {listas.map(({campo, label, opcoes, valor}) => {
        if (campo === 'cor') return <BuscaCor key={campo} cores={opcoes} valor={valor}
          selecionar={cor => escolher({...escolhas, cor})} />
        const Icone = icones[campo]
        return <label key={campo}>{label}
          <span className="tinta-seletor">
            <Icone className="tinta-icone" size={17} aria-hidden="true" />
            <select className="field" value={valor} disabled={!opcoes.length} onChange={e => escolher({...escolhas, [campo]: e.target.value})}>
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
        : !valida ? <p>Informe de 1 a 999 latas.</p> : !atual || !receita ? <p>Consultando…</p> : <>
          <h3>{receita.cor} <small>· {receita.marca} {receita.linha}</small></h3>
          <p>{q} × {receita.embalagem} · Base {atual.base}</p>
          <table><thead><tr><th>Pigmento</th><th>Por base</th><th>No pedido</th></tr></thead>
          <tbody>{atual.pigmentos.map(p => <tr key={p.nome}><td>{p.nome}</td><td>{ml(p.mlPorLata)}</td><td>{ml(p.mlTotal)}</td></tr>)}</tbody></table>
          <dl><div><dt>Volume total de pigmentos</dt><dd>{ml(atual.mlTotal)}</dd></div>
          <div><dt>Bases · {q} × {dinheiro(atual.baseCentavos)}</dt><dd>{dinheiro(atual.basesTotal)}</dd></div>
          <div><dt>Custo dos pigmentos</dt><dd>{dinheiro(atual.pigmentosTotal)}</dd></div>
          <div><dt>Preço por lata com acréscimo de {atual.markup}%</dt><dd>{dinheiro(atual.unitario)}</dd></div></dl>
          <footer>Total do orçamento <strong>{dinheiro(atual.total)}</strong></footer>
        </>}
    </article></div></div>
}

