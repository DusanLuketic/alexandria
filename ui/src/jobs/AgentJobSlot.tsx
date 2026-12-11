import { lazy, Suspense } from 'react'

const AgentJobIndicator = import.meta.env.DEV ? lazy(() => import('./AgentJobIndicator')) : null

export function AgentJobSlot({ compact = false }: { compact?: boolean }) {
  if (AgentJobIndicator === null) return null
  return (
    <Suspense fallback={null}>
      <AgentJobIndicator compact={compact} />
    </Suspense>
  )
}
