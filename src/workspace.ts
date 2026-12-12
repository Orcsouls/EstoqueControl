import type { ReactNode } from 'react'
import type { Store } from './model'

export type ChangeStore = (update: (current: Store) => Store) => void

export type WorkspaceProps = {
  store: Store
  setStore: ChangeStore
  storageNote: string
  connectionActions?: ReactNode
  financeStorageScope?: string
}
