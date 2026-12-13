import { createContext, useContext, type ReactNode } from 'react'
import { usePwaInstall, type PwaInstallState } from '../hooks/usePwaInstall'

const PwaContext = createContext<PwaInstallState | undefined>(undefined)

export function PwaProvider({ children }: { children: ReactNode }) {
  const value = usePwaInstall()
  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>
}

export function usePwa(): PwaInstallState {
  const ctx = useContext(PwaContext)
  if (!ctx) {
    throw new Error('usePwa must be used within a PwaProvider')
  }
  return ctx
}
