import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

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

export function FormActions({ close, submit }: { close: () => void; submit: string }) {
  return (
    <div className="mt-1 flex flex-wrap justify-end gap-2">
      <button type="button" className="button button-secondary" onClick={close}>Cancelar</button>
      <button type="submit" className="button button-primary">{submit}</button>
    </div>
  )
}
