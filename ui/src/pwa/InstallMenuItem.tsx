import { DownloadIcon } from 'lucide-react'
import { m } from '@/i18n'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { promptInstall, useCanInstall } from './installPrompt'

export function InstallMenuItem() {
  const canInstall = useCanInstall()
  if (!canInstall) return null
  return (
    <SidebarMenuItem>
      <SidebarMenuButton onClick={() => void promptInstall()}>
        <DownloadIcon />
        <span>{m.app.installApp}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
