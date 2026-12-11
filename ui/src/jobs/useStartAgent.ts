import { useState } from 'react'
import { toast } from 'sonner'
import type { AgentJobRequest } from '@/content/agentJobs'
import { m } from '@/i18n'

export function useStartAgent() {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = async (request: AgentJobRequest): Promise<boolean> => {
    if (!import.meta.env.DEV) return false
    setStarting(true)
    setError(null)
    try {
      const { startAgentJob } = await import('./agentJobStore')
      const job = await startAgentJob(request)
      toast.success(m.jobs.agentStarted, { description: m.jobs.agentStartedDescription(job.label) })
      return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : m.jobs.agentNotStarted)
      return false
    } finally {
      setStarting(false)
    }
  }

  return { start, starting, error, clearError: () => setError(null) }
}
