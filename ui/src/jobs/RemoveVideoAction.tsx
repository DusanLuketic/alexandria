import { useState } from 'react'
import { Trash2Icon } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { OrderActions } from '@/components/OrderActions'
import { removeVideoOrderText } from '@/content/agentJobs'
import { m } from '@/i18n'
import { useStartAgent } from './useStartAgent'

type TriggerVariant = 'destructive' | 'outline'
type TriggerSize = 'sm' | 'default'

function RemoveVideoButton({ folder, variant, size }: { folder: string; variant: TriggerVariant; size: TriggerSize }) {
  const [open, setOpen] = useState(false)
  const { start, starting, error, clearError } = useStartAgent()

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) clearError()
  }

  const confirm = async () => {
    if (starting) return
    if (await start({ kind: 'remove-video', folder })) changeOpen(false)
  }

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant={variant} size={size}>
          <Trash2Icon data-icon="inline-start" />
          {m.jobs.removeVideo.button}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.jobs.removeVideo.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.jobs.removeVideo.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <FieldError>{error}</FieldError> : null}
        <AlertDialogFooter>
          <AlertDialogCancel type="button">{m.jobs.removeVideo.cancel}</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={starting} onClick={() => void confirm()}>
            {starting ? m.jobs.starting : m.jobs.removeVideo.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function RemoveVideoAction({
  folder,
  variant = 'destructive',
  size = 'sm',
}: {
  folder: string
  variant?: TriggerVariant
  size?: TriggerSize
}) {
  if (import.meta.env.DEV) return <RemoveVideoButton folder={folder} variant={variant} size={size} />
  return <OrderActions order={removeVideoOrderText(folder)} copyLabel={m.jobs.removeVideo.copyOrder} />
}
