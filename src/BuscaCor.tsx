import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Palette } from 'lucide-react'

const lote = 60
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim()

export function BuscaCor({ cores, valor, selecionar }: {
  cores: string[], valor: string, selecionar: (cor: string) => void
}) {
  const id = useId()
  const lista = useRef<HTMLUListElement>(null)
  const [aberta, abrir] = useState(false)
  const [busca, buscar] = useState('')
  const [ativo, destacar] = useState(0)
  const [limite, ampliar] = useState(lote)
  const indice = useMemo(() => cores.map(cor => ({ cor, nome: normalizar(cor) })), [cores])
  const termo = normalizar(busca)
  const resultados = useMemo(() => indice.filter(item => item.nome.includes(termo)), [indice, termo])

  function iniciar() {
    if (aberta) return
    buscar('')
    const atual = Math.max(0, cores.indexOf(valor))
    destacar(atual)
    ampliar(Math.max(lote, atual + 1))
    abrir(true)
  }

  function confirmar(cor: string) {
    selecionar(cor)
    abrir(false)
  }

  useEffect(() => {
    if (aberta) lista.current?.children[ativo]?.scrollIntoView({ block: 'nearest' })
  }, [ativo, aberta, busca])

  return <div className="busca-cor">
    <label htmlFor={id}>Cor</label>
    <div className="tinta-seletor">
      <Palette className="tinta-icone" size={17} aria-hidden="true" />
      <input id={id} className="field" role="combobox" aria-autocomplete="list" autoComplete="off"
        disabled={!cores.length} aria-expanded={aberta} aria-controls={id + '-lista'}
        aria-activedescendant={aberta && resultados[ativo] ? id + '-' + ativo : undefined}
        placeholder={aberta ? 'Buscar cor…' : ''} value={aberta ? busca : valor}
        onFocus={iniciar} onClick={iniciar} onBlur={() => abrir(false)}
        onChange={e => { buscar(e.target.value); destacar(0); ampliar(lote); abrir(true) }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') { abrir(false); return }
          if (e.key === 'Enter' && aberta && resultados[ativo]) {
            e.preventDefault()
            confirmar(resultados[ativo].cor)
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!aberta) { iniciar(); return }
            const proximo = Math.max(0, Math.min(resultados.length - 1, ativo + (e.key === 'ArrowDown' ? 1 : -1)))
            destacar(proximo)
            if (proximo >= limite) ampliar(limite + lote)
          }
        }} />
      <ChevronDown className="tinta-seta" size={16} aria-hidden="true" />
    </div>
    <div hidden={!aberta} className="busca-cor-menu">
      <ul id={id + '-lista'} role="listbox" aria-label="Cores disponíveis" ref={lista}
        onScroll={e => {
          const el = e.currentTarget
          if (limite < resultados.length && el.scrollHeight - el.scrollTop - el.clientHeight < 80) ampliar(limite + lote)
        }}>
        {aberta && resultados.slice(0, limite).map(({cor}, i) =>
          <li key={cor} role="option" id={id + '-' + i} aria-selected={valor === cor}
            aria-setsize={resultados.length} aria-posinset={i+1} data-ativo={i === ativo}
            onMouseDown={e => e.preventDefault()} onClick={() => confirmar(cor)}>{cor}</li>)}
      </ul>
      {aberta && !resultados.length && <p role="status">Nenhuma cor encontrada.</p>}
    </div>
  </div>
}
