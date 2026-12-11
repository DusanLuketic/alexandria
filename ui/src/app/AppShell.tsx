import { useMemo, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { Link, Outlet, ScrollRestoration } from 'react-router'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { m } from '@/i18n'
import { AgentJobSlot } from '@/jobs/AgentJobSlot'
import { OfflineIndicator } from '@/pwa/OfflineIndicator'
import { PwaUpdatePrompt } from '@/pwa/PwaUpdatePrompt'
import { AppSidebar } from './AppSidebar'
import { CommandPalette } from './CommandPalette'
import { LogoMark } from './LogoMark'
import { PaletteContext, usePalette } from './paletteContext'

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/92 px-3 backdrop-blur md:hidden">
      <SidebarTrigger aria-label={m.app.openNavigation} />
      <Link to="/" className="flex items-center gap-2 rounded-md">
        <LogoMark className="size-6" />
        <span className="font-heading text-lg font-semibold">{m.app.appName}</span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        <AgentJobSlot compact />
        <OfflineIndicator />
        <PaletteButton />
      </div>
    </header>
  )
}

function PaletteButton() {
  const { setOpen } = usePalette()
  return (
    <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={m.app.searchLibrary}>
      <SearchIcon />
    </Button>
  )
}

export function AppShell() {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const palette = useMemo(() => ({ open: paletteOpen, setOpen: setPaletteOpen }), [paletteOpen])

  return (
    <PaletteContext.Provider value={palette}>
      <TooltipProvider delayDuration={350}>
        <SidebarProvider>
          <a
            href="#sadrzaj"
            onClick={(event) => {
              event.preventDefault()
              document.getElementById('sadrzaj')?.focus()
            }}
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-popover focus:px-3 focus:py-2"
          >
            {m.app.skipToContent}
          </a>
          <AppSidebar />
          <SidebarInset className="min-w-0">
            <MobileTopBar />
            <main id="sadrzaj" tabIndex={-1} className="min-w-0 flex-1 outline-none">
              <Outlet />
            </main>
          </SidebarInset>
          <CommandPalette />
          <PwaUpdatePrompt />
          <Toaster position="bottom-left" />
          <ScrollRestoration />
        </SidebarProvider>
      </TooltipProvider>
    </PaletteContext.Provider>
  )
}
