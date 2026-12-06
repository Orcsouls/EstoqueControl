import { useEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { orders } from './model'

export function Metric({ label, value, icon: Icon, tone = 'blue' }: {
  label: string
  value: number
  icon: LucideIcon
  tone?: 'blue' | 'amber' | 'red' | 'green'
}) {
  const tones = {
    blue: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-rose-50 text-rose-700',
    green: 'bg-emerald-50 text-emerald-700',
  }
  return (
    <div className="panel flex min-w-0 flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl sm:size-11 ${tones[tone]}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium leading-tight text-slate-600 sm:text-sm">{label}</p>
        <p className="mt-1 text-2xl font-bold leading-none tracking-tight text-ink tabular-nums sm:text-3xl">{value}</p>
      </div>
    </div>
  )
}

export function Badge({ tone, children }: { tone: 'blue' | 'amber' | 'red' | 'green' | 'neutral'; children: ReactNode }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-800',
    amber: 'bg-amber-50 text-amber-900',
    red: 'bg-rose-50 text-rose-800',
    green: 'bg-emerald-50 text-emerald-800',
    neutral: 'bg-slate-100 text-slate-700',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { element?.close() }
  }, [])

  return (
    <dialog ref={dialog} className="modal" aria-labelledby="modal-title" onCancel={(event) => {
      event.preventDefault()
      close()
    }}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <h2 className="text-lg font-bold tracking-tight text-ink" id="modal-title">{title}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={close}><X size={19} /></button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  )
}

export function OrderSelect() {
  return (
    <select name="order" className="field select" required defaultValue="">
      <option value="" disabled>Selecione um pedido</option>
      {Object.entries(orders).map(([id, customer]) => <option key={id} value={id}>#{id} · {customer}</option>)}
    </select>
  )
}

export function FormActions({ close, submit }: { close: () => void; submit: string }) {
  return (
    <div className="mt-1 flex flex-wrap justify-end gap-2">
      <button type="button" className="button button-secondary" onClick={close}>Cancelar</button>
      <button type="submit" className="button button-primary">{submit}</button>
    </div>
  )
}
