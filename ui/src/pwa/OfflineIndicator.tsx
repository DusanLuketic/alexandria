import { WifiOffIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { m } from '@/i18n'
import { useOnlineStatus } from '@/lib/hooks'

export function OfflineIndicator({ className }: { className?: string }) {
  const online = useOnlineStatus()
  if (online) return null
  return (
    <Badge variant="outline" className={className} role="status" title={m.app.offline.hint}>
      <WifiOffIcon />
      {m.app.offline.badge}
    </Badge>
  )
}
