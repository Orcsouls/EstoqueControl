import { useState } from 'react'
import type { FormEvent } from 'react'
import { ClipboardList, Copy, Package, PackageX, Pencil, TriangleAlert } from 'lucide-react'
import { brands } from './model'
import type { Balance } from './model'
import { Badge, FormActions, Metric, Modal } from './ui'

const brandTones = {
  Iquine: 'bg-brand-50 text-brand-700',
  Coral: 'bg-rose-50 text-rose-700',
  Suvinil: 'bg-emerald-50 text-emerald-700',
}

function StockStatus({ product }: { product: Balance }) {
  if (product.available === 0) return <Badge tone="red">Sem saldo</Badge>
  if (product.available < product.minimum) return <Badge tone="amber">Abaixo do mínimo</Badge>
  if (product.available === product.minimum) return <Badge tone="amber">No mínimo</Badge>
  return <Badge tone="green">Em dia</Badge>
}

export function Stock({ balances, setMinimum, notify }: {
  balances: Balance[]
  setMinimum: (productId: string, minimum: number) => void
  notify: (text: string) => void
}) {
  const [brand, setBrand] = useState('Todas')
  const [editing, setEditing] = useState<Balance | null>(null)
  const visible = balances.filter((product) => brand === 'Todas' || product.brand === brand)
  const alerts = visible.filter((product) => product.alert)
  const groups = brands.map((name) => ({
    name,
    items: alerts.filter((product) => product.brand === name),
  })).filter(({ items }) => items.length)

  const replenish = (product: Balance) => product.minimum + 1 - product.available
  const close = () => setEditing(null)

  async function copyList() {
    const list = groups.map(({ name, items }) => [
      name,
      ...items.map((product) => `- ${product.name} ${product.size}: ${replenish(product)} un.`),
    ].join('\n')).join('\n\n')
    try {
      await navigator.clipboard.writeText(list)
      notify('Lista de reposição copiada.')
    } catch {
      notify('O navegador bloqueou a cópia da lista.')
    }
  }

  function saveMinimum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    const minimum = Number(new FormData(event.currentTarget).get('minimum'))
    if (!Number.isInteger(minimum) || minimum < 0 || minimum > 9999) return
    setMinimum(editing.id, minimum)
    close()
    notify('Estoque mínimo atualizado.')
  }

  return (
    <>
      <div className="metrics">
        <Metric label="Produtos monitorados" value={visible.length} icon={Package} />
        <Metric label="Produtos em alerta" value={alerts.length} icon={TriangleAlert} tone="amber" />
        <Metric label="Produtos sem saldo" value={alerts.filter((item) => item.available === 0).length} icon={PackageX} tone="red" />
      </div>
      <div className="dashboard-grid">
        <article className="panel min-w-0 overflow-hidden" aria-labelledby="stock-table-title">
          <header className="panel-head">
            <div>
              <h2 id="stock-table-title">Monitor de estoque</h2>
              <p>O saldo disponível já desconta as reservas.</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
              Marca
              <select className="field select" value={brand} onChange={(event) => setBrand(event.target.value)}>
                {['Todas', ...brands].map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
          </header>
          <table className="data-table" role="table" aria-label="Saldos e mínimos">
            <thead>
              <tr><th scope="col">Produto</th><th scope="col" className="numeric">Disponível</th><th scope="col" className="numeric">Mínimo</th><th scope="col">Situação</th><th scope="col"><span className="sr-only">Ações</span></th></tr>
            </thead>
            <tbody>
              {visible.map((product) => (
                <tr key={product.id} role="row">
                  <td role="cell">
                    <div className="flex items-center gap-3">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${brandTones[product.brand]}`}>
                        <Package size={16} aria-hidden="true" />
                      </span>
                      <div>
                        <span className="block font-semibold text-ink">{product.name}</span>
                        <span className="block text-xs text-slate-600">{product.brand} · {product.size}</span>
                      </div>
                    </div>
                  </td>
                  <td role="cell" className={`numeric font-semibold ${product.available === 0 ? 'text-rose-700' : 'text-ink'}`} data-label="Disponível">{product.available}</td>
                  <td role="cell" className="numeric text-slate-600" data-label="Mínimo">{product.minimum}</td>
                  <td role="cell"><StockStatus product={product} /></td>
                  <td role="cell" className="numeric">
                    <button type="button" className="icon-button" aria-label={`Ajustar mínimo: ${product.brand} ${product.name}`} onClick={() => setEditing(product)}><Pencil size={15} aria-hidden="true" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
        <aside className="panel overflow-hidden" aria-labelledby="replenishment-title">
          <header className="panel-head !items-start">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><ClipboardList size={18} aria-hidden="true" /></span>
              <div><h2 id="replenishment-title">Lista de reposição</h2><p>Unidades para superar o mínimo.</p></div>
            </div>
          </header>
          {groups.length ? (
            <>
              <ul className="space-y-4 px-4 pb-5 sm:px-5">
                {groups.map(({ name, items }) => (
                  <li key={name} className="border-t border-line pt-3">
                    <p className="text-xs font-bold tracking-wide text-slate-600 uppercase">{name}</p>
                    <ul className="mt-1.5 space-y-2">
                      {items.map((product) => (
                        <li key={product.id} className="flex items-start justify-between gap-2 text-sm">
                          <span className="text-slate-700">{product.name} <span className="whitespace-nowrap text-slate-500">{product.size}</span></span>
                          <span className="shrink-0 rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-800">+{replenish(product)} un.</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line p-4 sm:px-5">
                <button type="button" className="button button-secondary w-full" onClick={copyList}><Copy size={16} aria-hidden="true" /> Copiar lista</button>
              </div>
            </>
          ) : <p className="px-5 pb-5 text-sm text-slate-600">Nenhum produto precisa de reposição nesta seleção.</p>}
        </aside>
      </div>
      {editing && (
        <Modal title="Ajustar estoque mínimo" close={close}>
          <form className="grid gap-4" onSubmit={saveMinimum}>
            <p className="text-sm text-slate-600">{editing.brand} · {editing.name} · {editing.size}</p>
            <label className="form-label">
              Mínimo em unidades
              <input className="field" name="minimum" type="number" min="0" max="9999" step="1" defaultValue={editing.minimum} required autoFocus />
            </label>
            <FormActions close={close} submit="Salvar mínimo" />
          </form>
        </Modal>
      )}
    </>
  )
}
