import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { m } from '@/i18n'
import { cn } from '@/lib/utils'

export function OrderActions({
  order,
  copyLabel,
  copyVariant = 'outline',
  className,
  children,
}: {
  order: string | null
  copyLabel: string
  copyVariant?: 'outline' | 'default' | 'secondary'
  className?: string
  children?: ReactNode
}) {
  const [manualOrder, setManualOrder] = useState<string | null>(null)
  const manualRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (manualOrder !== null) manualRef.current?.select()
  }, [manualOrder])

  const copyOrder = async () => {
    if (order === null) return
    try {
      await navigator.clipboard.writeText(order)
      setManualOrder(null)
      toast.success(m.components.orderCopied)
    } catch {
      setManualOrder(order)
      toast.error(m.components.copyFailed)
    }
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button type="button" variant={copyVariant} size="sm" disabled={order === null} onClick={() => void copyOrder()}>
          {copyLabel}
        </Button>
      </div>
      {manualOrder !== null ? (
        <Textarea
          ref={manualRef}
          readOnly
          value={manualOrder}
          aria-label={m.components.orderLabel}
          className="max-w-[62ch] text-sm"
          onFocus={(event) => event.currentTarget.select()}
        />
      ) : null}
    </div>
  )
}
