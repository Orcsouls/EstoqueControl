import { useState } from 'react'
import type { FormEvent } from 'react'
import { Boxes, PackageCheck, Plus, ShoppingBag } from 'lucide-react'
import type { Balance, Reservation } from './model'
import { orders } from './model'
import { Badge, FormActions, Metric, Modal, OrderSelect } from './ui'

export function Reservations({ balances, items, create, release, open, close }: {
  balances: Balance[]
  items: Reservation[]
  create: (order: string, productId: string, quantity: number) => void
  release: (id: number) => void
  open: boolean
  close: () => void
}) {
  const active = items.filter((item) => !item.released)

  return (
    <>
      <div className="metrics">
        <Metric label="Reservas ativas" value={active.length} icon={PackageCheck} />
        <Metric label="Unidades reservadas" value={active.reduce((total, item) => total + item.quantity, 0)} icon={Boxes} />
        <Metric label="Pedidos com reserva" value={new Set(active.map((item) => item.order)).size} icon={ShoppingBag} />
      </div>
      <div className="dashboard-grid">
        <article className="panel min-w-0 overflow-hidden" aria-labelledby="reserve-table-title">
          <header className="panel-head">
            <div><h2 id="reserve-table-title">Pedidos e separação</h2><p>Gerencie as unidades comprometidas com cada venda.</p></div>
          </header>
          <table className="data-table" role="table" aria-label="Reservas de estoque">
            <thead><tr><th scope="col">Pedido</th><th scope="col">Produto</th><th scope="col" className="numeric">Un.</th><th scope="col">Situação</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>
              {[...items].reverse().map((item) => {
                const product = balances.find(({ id }) => id === item.productId)
                if (!product) return null
                return (
                  <tr key={item.id} role="row">
                    <td role="cell"><span className="block font-bold text-brand-800">#{item.order}</span><span className="text-xs text-slate-600">{orders[item.order]}</span></td>
                    <td role="cell"><span className="block font-semibold text-ink">{product.name}</span><span className="text-xs text-slate-600">{product.brand} · {product.size}</span></td>
                    <td role="cell" className="numeric font-semibold" data-label="Unidades">{item.quantity}</td>
                    <td role="cell">{item.released ? <Badge tone="neutral">Liberada</Badge> : <Badge tone="blue">Reservada</Badge>}</td>
                    <td role="cell" className="numeric">{!item.released && <button type="button" className="button button-secondary button-small" aria-label={`Liberar reserva de ${product.name} do pedido ${item.order}`} onClick={() => release(item.id)}>Liberar</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!items.length && <p className="border-t border-line p-5 text-sm text-slate-600">Nenhuma reserva registrada.</p>}
        </article>
        <aside className="panel" aria-labelledby="balance-title">
          <header className="panel-head">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><Boxes size={18} aria-hidden="true" /></span>
              <div><h2 id="balance-title">Saldo para venda</h2><p>Estoque físico menos reservas ativas.</p></div>
            </div>
          </header>
          <ul className="px-4 pb-2 sm:px-5">
            {balances.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-2 border-t border-line py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">{product.name} · {product.size}</p>
                  <p className="text-xs text-slate-600">{product.brand} · {product.reserved} un. reservadas</p>
                </div>
                <span className="shrink-0 font-bold text-brand-800 tabular-nums">{product.available} un.</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      {open && <ReserveForm balances={balances} create={create} close={close} />}
    </>
  )
}

function ReserveForm({ balances, create, close }: {
  balances: Balance[]
  create: (order: string, productId: string, quantity: number) => void
  close: () => void
}) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const order = String(data.get('order'))
    const product = balances.find(({ id }) => id === data.get('product'))
    const quantity = Number(data.get('quantity'))
    if (!product || !Number.isInteger(quantity) || quantity < 1) return
    if (quantity > product.available) {
      setError(`Saldo insuficiente. Disponível: ${product.available} un.`)
      return
    }
    create(order, product.id, quantity)
    close()
  }

  return (
    <Modal title="Nova reserva" close={close}>
      <form className="grid gap-4" onSubmit={submit} onChange={() => setError('')}>
        <label className="form-label">Pedido <OrderSelect /></label>
        <label className="form-label">
          Produto
          <select name="product" required defaultValue="" className="field select">
            <option value="" disabled>Selecione um produto</option>
            {balances.map((product) => <option key={product.id} value={product.id}>{product.brand} · {product.name} · {product.size} ({product.available} disp.)</option>)}
          </select>
        </label>
        <label className="form-label">Quantidade em unidades<input className="field" name="quantity" type="number" min="1" max="9999" defaultValue="1" required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions close={close} submit="Confirmar reserva" />
      </form>
    </Modal>
  )
}

export function NewReservationButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="button button-primary" onClick={onClick}><Plus size={18} aria-hidden="true" /> Nova reserva</button>
}
