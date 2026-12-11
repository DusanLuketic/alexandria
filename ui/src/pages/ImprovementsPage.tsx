import { useEffect, useId, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ExternalLinkIcon, RefreshCwIcon } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Markdown } from '@/components/markdown/Markdown'
import { OrderActions } from '@/components/OrderActions'
import {
  improvementProjectByKey,
  improvementProjects,
  PROPOSAL_STATUSES,
  ticketOrderText,
  type ImprovementProject,
  type Proposal,
  type ProposalStatus,
} from '@/content/improvements'
import { MAX_DECISION_LENGTH, allowedNextStatuses, isFinalStatus, isShownByDefault } from '@/content/proposalBlocks'
import { projectsConfigErrors } from '@/content/proposalProjects'
import { markProposalSeen, useIsNewProposal } from '@/content/seenProposals'
import { formatDate, m } from '@/i18n'
import { improvementsPath } from '@/app/paths'
import { usePageTitle } from '@/app/usePageTitle'
import { cn } from '@/lib/utils'
import { ExtractProposalsDialog } from '@/jobs/ExtractProposalsDialog'
import { useStartAgent } from '@/jobs/useStartAgent'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { BenefitBadge, CostBadge, StatusBadge } from '@/proposals/ProposalBadges'
import { STATUS_LABELS, followsTicket } from '@/proposals/proposalLabels'

interface StatusOverride {
  from: ProposalStatus | null
  to: ProposalStatus
}

function isStatus(value: string): value is ProposalStatus {
  return (PROPOSAL_STATUSES as string[]).includes(value)
}

function ProposalField({ label, markdown, basePath }: { label: string; markdown: string; basePath: string }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</h3>
      {markdown ? (
        <Markdown markdown={markdown} basePath={basePath} className="text-[0.98rem]" />
      ) : (
        <p className="text-sm text-muted-foreground italic">{m.proposals.notStated}</p>
      )}
    </section>
  )
}

function StatusControl({ proposal, saving, onChange }: { proposal: Proposal; saving: boolean; onChange: (status: ProposalStatus) => void }) {
  if (followsTicket(proposal)) return <StatusBadge proposal={proposal} />
  const options = proposal.status ? [proposal.status, ...allowedNextStatuses(proposal.status)] : PROPOSAL_STATUSES
  return (
    <Select value={proposal.status ?? ''} onValueChange={(value) => isStatus(value) && onChange(value)} disabled={saving}>
      <SelectTrigger size="sm" aria-label={m.improvements.statusLabel} className="rounded-full">
        <SelectValue placeholder={m.proposals.statusRaw(proposal.statusRaw)} />
      </SelectTrigger>
      <SelectContent>
        {options.map((status) => (
          <SelectItem key={status} value={status}>
            {STATUS_LABELS[status]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function RejectDialog({
  proposal,
  saving,
  onCancel,
  onConfirm,
}: {
  proposal: Proposal | null
  saving: boolean
  onCancel: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const reasonId = useId()
  const trimmed = reason.trim()
  const tooLong = trimmed.length > MAX_DECISION_LENGTH

  return (
    <Dialog
      open={proposal !== null}
      onOpenChange={(open) => {
        if (!open) {
          setReason('')
          onCancel()
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{m.improvements.rejectTitle}</DialogTitle>
          <DialogDescription>{proposal?.title}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (trimmed === '' || tooLong || saving) return
            onConfirm(trimmed)
            setReason('')
          }}
        >
          <Field>
            <FieldLabel htmlFor={reasonId}>{m.improvements.reason}</FieldLabel>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value.replace(/[\r\n]+/g, ' '))}
              placeholder={m.improvements.reasonPlaceholder}
              rows={3}
              autoFocus
            />
            <FieldDescription>{m.improvements.reasonHint}</FieldDescription>
            {tooLong ? <FieldError>{m.improvements.reasonTooLong(MAX_DECISION_LENGTH)}</FieldError> : null}
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={trimmed === '' || tooLong || saving}>
              {saving ? m.improvements.saving : m.improvements.rejectTitle}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function TicketAction({ proposal, tracker }: { proposal: Proposal; tracker: string }) {
  if (proposal.ticket) {
    const { id, url } = proposal.ticket
    return url ? (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm font-medium underline decoration-primary/50 decoration-1 underline-offset-4"
      >
        {m.proposals.ticket(id)}
        <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
        <span className="sr-only">{m.proposals.opensInNewTab}</span>
      </a>
    ) : (
      <span className="text-sm font-medium">{m.proposals.ticket(id)}</span>
    )
  }
  if (isFinalStatus(proposal.status) || tracker === '') return null

  if (!import.meta.env.DEV) return <OrderActions order={ticketOrderText(proposal, tracker)} copyLabel={m.improvements.createTicket} />

  return (
    <OrderActions order={ticketOrderText(proposal, tracker)} copyLabel={m.improvements.copyOrder}>
      <TicketJobButton proposal={proposal} />
    </OrderActions>
  )
}

function TicketJobButton({ proposal }: { proposal: Proposal }) {
  const { start, starting, error } = useStartAgent()

  const startTicketJob = () => {
    if (starting) return
    void start({ kind: 'ticket', project: proposal.projectKey, proposalId: proposal.id })
  }

  return (
    <>
      <Button type="button" size="sm" disabled={starting} onClick={startTicketJob}>
        {starting ? m.improvements.startingAgent : m.improvements.createTicket}
      </Button>
      {error !== null && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  )
}

function ProposalCard({
  proposal,
  tracker,
  basePath,
  highlighted,
  canEditStatus,
  saving,
  onStatusChange,
}: {
  proposal: Proposal
  tracker: string
  basePath: string
  highlighted: boolean
  canEditStatus: boolean
  saving: boolean
  onStatusChange: (proposal: Proposal, status: ProposalStatus) => void
}) {
  const isNew = useIsNewProposal(proposal)
  return (
    <li
      id={proposal.id}
      onClickCapture={isNew ? () => markProposalSeen(proposal) : undefined}
      className={cn(
        'scroll-mt-6 rounded-xl border px-5 py-6 sm:px-7',
        highlighted && 'border-primary/50 bg-marginalia text-marginalia-foreground',
      )}
    >
      <div className="flex flex-wrap items-center gap-2" aria-label={m.video.proposalProperties}>
        {isNew ? <Badge title={m.proposals.newBadgeTitle}>{m.proposals.newBadge}</Badge> : null}
        {canEditStatus ? (
          <StatusControl proposal={proposal} saving={saving} onChange={(status) => onStatusChange(proposal, status)} />
        ) : (
          <StatusBadge proposal={proposal} />
        )}
        <BenefitBadge proposal={proposal} />
        <CostBadge proposal={proposal} />
      </div>
      <h2 className="mt-3 font-heading text-[1.4rem] leading-snug font-semibold tracking-[-0.01em] text-balance sm:text-[1.6rem]">
        <Link to={improvementsPath(proposal.projectKey, proposal.id)} className="decoration-primary/50 decoration-1 underline-offset-4 hover:underline">
          {proposal.title}
        </Link>
      </h2>
      {proposal.benefit && proposal.benefitReason ? (
        <p className="mt-2 max-w-[62ch] font-serif text-[1.02rem] leading-relaxed text-muted-foreground">{proposal.benefitReason}</p>
      ) : null}
      <div className="mt-4">
        <TicketAction proposal={proposal} tracker={tracker} />
      </div>
      <div className="mt-5 flex flex-col gap-5">
        {proposal.decision ? <ProposalField label={m.proposals.fields.decision} markdown={proposal.decision} basePath={basePath} /> : null}
        <ProposalField label={m.proposals.fields.currentState} markdown={proposal.currentState} basePath={basePath} />
        <ProposalField label={m.proposals.fields.proposal} markdown={proposal.proposal} basePath={basePath} />
        <ProposalField label={m.proposals.fields.sources} markdown={proposal.sources} basePath={basePath} />
        <ProposalField label={m.proposals.fields.risk} markdown={proposal.risk} basePath={basePath} />
      </div>
    </li>
  )
}

function ProjectPanel({ project }: { project: ImprovementProject }) {
  const [params, setParams] = useSearchParams()
  const statuses = params.getAll('status').filter(isStatus)
  const highlightedId = params.get('proposal') ?? ''

  const [overrides, setOverrides] = useState<Record<string, StatusOverride>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<Proposal | null>(null)

  const proposals = useMemo(
    () =>
      project.proposals.map((proposal) => {
        const override = overrides[proposal.id]
        if (!override || override.from !== proposal.status) return proposal
        return { ...proposal, status: override.to, statusRaw: override.to, decision: isFinalStatus(override.to) ? proposal.decision : '' }
      }),
    [project, overrides],
  )

  const hasFilter = statuses.length > 0

  const visible = useMemo(
    () =>
      proposals.filter((proposal) => {
        if (statuses.length > 0) return proposal.status !== null && statuses.includes(proposal.status)
        return isShownByDefault(proposal.status) || proposal.id === highlightedId
      }),
    [proposals, statuses, highlightedId],
  )
  const hiddenCount = hasFilter ? 0 : proposals.length - visible.length
  const isInView = (status: ProposalStatus) => (hasFilter ? statuses.includes(status) : isShownByDefault(status))

  const saveStatus = async (proposal: Proposal, status: ProposalStatus, reason: string, offerUndo: boolean) => {
    if (status === proposal.status || savingId !== null || !import.meta.env.DEV) return
    const base = project.proposals.find((candidate) => candidate.id === proposal.id)
    const previous = proposal.status
    setSavingId(proposal.id)
    try {
      const { saveProposalStatus } = await import('@/content/saveProposalStatus')
      await saveProposalStatus(project.key, proposal.id, status, reason)
      setOverrides((current) => ({ ...current, [proposal.id]: { from: base?.status ?? null, to: status } }))
      setRejecting(null)
      const undo =
        offerUndo && previous !== null && !isInView(status) && allowedNextStatuses(status).includes(previous)
          ? { label: m.improvements.undo, onClick: () => void saveStatus({ ...proposal, status }, previous, '', false) }
          : undefined
      const message = isInView(status) ? m.improvements.statusChanged(STATUS_LABELS[status]) : m.improvements.statusFiltered(STATUS_LABELS[status])
      toast.success(message, { action: undo })
    } catch (error) {
      toast.error(error instanceof TypeError ? m.improvements.serverUnavailable : error instanceof Error ? error.message : m.improvements.statusNotSaved)
    } finally {
      setSavingId(null)
    }
  }

  const changeStatus = (proposal: Proposal, status: ProposalStatus) => {
    if (status === 'odbijeno') setRejecting(proposal)
    else void saveStatus(proposal, status, '', true)
  }

  useEffect(() => {
    if (!highlightedId) return
    document.getElementById(highlightedId)?.scrollIntoView({ block: 'start' })
  }, [highlightedId, project.key, visible.length])

  const setStatuses = (values: string[]) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('status')
        for (const value of values) next.append('status', value)
        return next
      },
      { replace: true, preventScrollReset: true },
    )

  const processedCount = project.processedNotes.length

  return (
    <section aria-label={project.title} className="mt-8">
      <div className="max-w-[62ch] text-sm text-muted-foreground">
        {project.url ? (
          <a
            href={project.url}
            target="_blank"
            rel="noreferrer"
            className="mb-2 flex w-fit items-center gap-1 underline decoration-primary/50 decoration-1 underline-offset-4"
          >
            {project.url.replace(/^https:\/\//, '')}
            <ExternalLinkIcon aria-hidden className="size-3.5" />
          </a>
        ) : null}
        {m.improvements.processed(m.common.counts.notes(processedCount))}{' '}
        {project.processedNotes.length > 0 ? (
          <details className="mt-2 inline-block align-top">
            <summary className="cursor-pointer underline decoration-1 underline-offset-4">{m.improvements.showList}</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {project.processedNotes.map((note) => (
                <li key={note.folder}>
                  <Link to={`/video/${note.folder}`} className="underline decoration-primary/50 decoration-1 underline-offset-4">
                    {note.folder}
                  </Link>
                  <span className="tabular-nums"> · {formatDate(note.date)}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
        <span className="w-16 shrink-0 pt-1.5 text-sm text-muted-foreground" id="status-label">
          {m.improvements.status}
        </span>
        <ToggleGroup
          type="multiple"
          variant="outline"
          size="sm"
          spacing={1}
          value={statuses}
          onValueChange={setStatuses}
          aria-labelledby="status-label"
          className="flex-wrap justify-start"
        >
          {PROPOSAL_STATUSES.map((status) => (
            <ToggleGroupItem key={status} value={status} className="rounded-full px-3">
              {STATUS_LABELS[status]}
              <span className="text-muted-foreground tabular-nums">
                {proposals.filter((proposal) => proposal.status === status).length}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {import.meta.env.DEV ? null : (
        <p className="mt-4 max-w-[62ch] text-sm text-muted-foreground">{m.improvements.devOnly}</p>
      )}

      <div className="mt-8 flex items-center justify-between gap-4 text-sm">
        <p aria-live="polite" className="text-muted-foreground">
          {hasFilter
            ? m.improvements.shownOf(visible.length, m.common.counts.proposals(proposals.length))
            : m.common.counts.proposals(visible.length)}
          {hiddenCount > 0 ? m.improvements.hiddenSuffix(hiddenCount) : ''}
        </p>
        {hasFilter ? (
          <Button variant="ghost" size="sm" onClick={() => setStatuses([])}>
            {m.improvements.clearFilter}
          </Button>
        ) : null}
      </div>
      <Separator className="mt-3" />

      {visible.length > 0 ? (
        <ol className="mt-6 flex flex-col gap-6">
          {visible.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              tracker={project.tracker}
              basePath={project.path}
              highlighted={proposal.id === highlightedId}
              canEditStatus={import.meta.env.DEV}
              saving={savingId === proposal.id}
              onStatusChange={changeStatus}
            />
          ))}
        </ol>
      ) : (
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">
              {project.proposals.length === 0 ? m.improvements.emptyNone : hasFilter ? m.improvements.emptyStatus : m.improvements.emptyNew}
            </EmptyTitle>
            <EmptyDescription>
              {project.proposals.length === 0
                ? m.improvements.emptyNoneHint
                : hasFilter
                  ? m.improvements.emptyStatusHint
                  : m.improvements.emptyNewHint}
            </EmptyDescription>
          </EmptyHeader>
          {hasFilter ? (
            <EmptyContent>
              <Button variant="outline" onClick={() => setStatuses([])}>
                {m.improvements.clearFilter}
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      )}

      <RejectDialog
        proposal={rejecting}
        saving={rejecting !== null && savingId === rejecting.id}
        onCancel={() => setRejecting(null)}
        onConfirm={(reason) => {
          if (rejecting) void saveStatus(rejecting, 'odbijeno', reason, true)
        }}
      />
    </section>
  )
}

let ticketSyncStarted = false

async function runTicketSync(quiet: boolean) {
  try {
    const { syncProposalTickets } = await import('@/content/saveProposalStatus')
    const summary = await syncProposalTickets()
    if (summary.errors > 0) toast.error(m.improvements.ticketsNotRead(summary.errors))
    if (summary.changed > 0) toast.success(m.improvements.syncedWithTicket(m.common.counts.proposals(summary.changed)))
    else if (!quiet) toast.success(m.improvements.allFollowTickets(summary.checked))
  } catch (error) {
    if (!quiet) toast.error(error instanceof Error ? error.message : m.improvements.syncFailed)
  }
}

function TicketSyncButton() {
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (ticketSyncStarted) return
    ticketSyncStarted = true
    void runTicketSync(true)
  }, [])

  const sync = async () => {
    setSyncing(true)
    await runTicketSync(false)
    setSyncing(false)
  }

  return (
    <Button variant="ghost" disabled={syncing} onClick={() => void sync()} title={m.improvements.syncHint}>
      <RefreshCwIcon className={cn(syncing && 'animate-spin')} />
      {syncing ? m.improvements.syncing : m.improvements.syncWithTickets}
    </Button>
  )
}

function ProjectsConfigAlert() {
  if (projectsConfigErrors.length === 0) return null
  return (
    <Alert variant="destructive" className="max-w-[62ch]">
      <AlertTitle>{m.improvements.configError}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-4">
          {projectsConfigErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}

export function ImprovementsPage() {
  const { project: projectKey } = useParams()
  const navigate = useNavigate()
  const project = projectKey ? improvementProjectByKey.get(projectKey) : undefined
  usePageTitle(project ? m.improvements.pageTitle(project.title) : m.improvements.title)

  if (improvementProjects.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[64rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
        <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.improvements.title}</h1>
        <div className="mt-6">
          <ProjectsConfigAlert />
        </div>
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">{m.improvements.noProjectsTitle}</EmptyTitle>
            <EmptyDescription>{m.improvements.noProjectsDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }
  if (!projectKey) return <Navigate to={improvementsPath(improvementProjects[0]?.key)} replace />
  if (!project) return <NotFoundPage message={m.improvements.projectNotFound} />

  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.improvements.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {import.meta.env.DEV ? <TicketSyncButton /> : null}
            <ExtractProposalsDialog key={project.key} defaultProject={project.key} />
          </div>
        </div>
        <p className="max-w-[56ch] font-serif text-lg leading-relaxed text-muted-foreground">{m.improvements.intro}</p>
        <ProjectsConfigAlert />
      </header>

      <Tabs value={project.key} onValueChange={(key) => navigate(improvementsPath(key))} className="mt-10">
        <TabsList aria-label={m.improvements.projects}>
          {improvementProjects.map((item) => (
            <TabsTrigger key={item.key} value={item.key}>
              {item.title}
              <span className="text-muted-foreground tabular-nums" title={m.improvements.proposedCountTitle}>
                {item.proposals.filter((proposal) => isShownByDefault(proposal.status)).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <ProjectPanel key={project.key} project={project} />
    </div>
  )
}
