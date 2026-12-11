import { createContext, useContext } from 'react'

export interface PaletteControls {
  open: boolean
  setOpen: (open: boolean) => void
}

export const PaletteContext = createContext<PaletteControls>({ open: false, setOpen: () => undefined })

export function usePalette(): PaletteControls {
  return useContext(PaletteContext)
}
