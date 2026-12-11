import { useEffect, useState } from 'react'
import { BotIcon, RotateCwIcon, SquareIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { isActiveStatus, type AgentJob, type AgentJobStatus } from '@/content/agentJobs'
import { m } from '@/i18n'
import { cn } from '@/lib/utils'
import { cancelAgentJob, dismissAgentJob, loadAgentJobsOnce, useAgentJobs } from './agentJobStore'

const STATUS_LABELS: Record<AgentJobStatus, string> = {
  running: m.jobs.indicator.statusRunning,
  publishing: m.jobs.indicator.statusPublishing,
  done: m.jobs.indicator.statusDone,
  failed: m.jobs.indicator.statusFailed,
  cancelled: m.jobs.indicator.statusCancelled,
}

function statusVariant(status: AgentJobStatus): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'done') return 'default'
  if (status === 'failed') return 'destructive'
  if (isActiveStatus(status)) return 'secondary'
  return 'outline'
}

function formatElapsed(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}

function useElapsed(job: AgentJob): string {
  const active = isActiveStatus(job.status)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  const end = job.endedAt ? Date.parse(job.endedAt) : now
  return formatElapsed(end - Date.parse(job.startedAt))
}

function CompactJobBadge({ job }: { job: AgentJob }) {
  const elapsed = useElapsed(job)
  return (
    <Badge variant="secondary" role="status" className="tabular-nums" title={job.label}>
      <BotIcon />
      {m.jobs.indicator.agent} {elapsed}
    </Badge>
  )
}

function AgentJobCard({ job, lost }: { job: AgentJob; lost: boolean }) {
  const elapsed = useElapsed(job)
  const [cancelling, setCancelling] = useState(false)
  const running = job.status === 'running' && !lost
  const active = isActiveStatus(job.status) && !lost
  const warned = job.status === 'done' && !lost && job.warning !== null

  const cancel = async () => {
    setCancelling(true)
    await cancelAgentJob(job.id)
    setCancelling(false)
  }

  return (
    <section aria-label={m.jobs.indicator.jobAria(job.label)} className="flex flex-col gap-2 rounded-lg border border-sidebar-border bg-background/60 p-3 text-sm">
      <div className="flex items-center gap-2">
        <BotIcon className={cn('size-4 shrink-0 text-muted-foreground', active && 'animate-pulse text-primary')} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate font-medium" title={job.label}>
          {job.label}
        </span>
        {!active ? (
          <Button variant="ghost" size="icon-xs" onClick={() => dismissAgentJob(job.id)} aria-label={m.jobs.indicator.dismiss}>
            <XIcon />
          </Button>
        ) : null}
      </div>
      <div className="flex items-center gap-2" role="status">
        {warned ? (
          <Badge variant="outline" className="border-warning/60 text-warning-foreground">
            {m.jobs.indicator.doneWithWarning}
          </Badge>
        ) : (
          <Badge variant={statusVariant(lost ? 'failed' : job.status)}>{lost ? m.jobs.indicator.statusUnknown : STATUS_LABELS[job.status]}</Badge>
        )}
        <span className="text-xs text-muted-foreground tabular-nums">{elapsed}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{job.message}</p>
      {warned ? <p className="text-xs leading-relaxed text-warning-foreground">{job.warning}</p> : null}
      <div className="flex flex-wrap gap-2">
        {running ? (
          <Button variant="outline" size="xs" disabled={cancelling} onClick={() => void cancel()}>
            <SquareIcon />
            {m.jobs.indicator.cancel}
          </Button>
        ) : !active ? (
          <Button variant="outline" size="xs" onClick={() => window.location.reload()}>
            <RotateCwIcon />
            {m.jobs.indicator.refresh}
          </Button>
        ) : null}
      </div>
      <details className="group">
        <summary className="cursor-pointer text-xs text-muted-foreground underline decoration-1 underline-offset-4">
          {m.jobs.indicator.output(job.tail.length)}
        </summary>
        <pre className="mt-2 max-h-60 overflow-auto rounded-md bg-muted p-2 font-mono text-[0.7rem] leading-snug whitespace-pre-wrap break-words">
          {job.tail.length > 0 ? job.tail.join('\n') : m.jobs.indicator.noOutput}
        </pre>
        <p className="mt-1 text-[0.7rem] break-all text-muted-foreground">{m.jobs.indicator.fullOutput(job.logPath)}</p>
      </details>
    </section>
  )
}

export default function AgentJobIndicator({ compact = false }: { compact?: boolean }) {
  const { jobs, lostIds, serverError, dismissedIds } = useAgentJobs()

  useEffect(() => {
    loadAgentJobsOnce()
  }, [])

  const visible = jobs.filter((job) => lostIds.includes(job.id) || !dismissedIds.includes(job.id))
  const active = visible.filter((job) => isActiveStatus(job.status) && !lostIds.includes(job.id))

  if (compact) {
    const [single] = active
    if (single === undefined) return null
    if (active.length === 1) return <CompactJobBadge job={single} />
    return (
      <Badge variant="secondary" role="status" title={active.map((job) => job.label).join('\n')}>
        <BotIcon />
        {m.jobs.indicator.agents(active.length)}
      </Badge>
    )
  }

  if (visible.length === 0) return null

  return (
    <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
      {serverError ? <p className="text-xs leading-relaxed text-destructive">{serverError}</p> : null}
      {visible.map((job) => (
        <AgentJobCard key={job.id} job={job} lost={lostIds.includes(job.id)} />
      ))}
    </div>
  )
}
