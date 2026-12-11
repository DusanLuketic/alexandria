import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { AGENT_JOB_BASE, AGENT_JOB_ROUTES } from '@/content/agentJobApi'
import { isActiveStatus, type AgentJob, type AgentJobRequest } from '@/content/agentJobs'
import { parseVideoSettings, type VideoSettings } from '@/content/videoSettings'
import { localRequestHeaders, m } from '@/i18n'

export interface AgentJobsView {
  jobs: AgentJob[]
  lostIds: readonly string[]
  loaded: boolean
  serverError: string | null
  dismissedIds: readonly string[]
}

const POLL_MS = 2000
const RETRY_MS = 5000
const DISMISSED_KEY = 'alexandria-agent-poslovi-zatvoreni'
const KEPT_DISMISSED_IDS = 50
const SERVER_DOWN_MESSAGE = m.jobs.store.serverDown
const LOST_MESSAGE = m.jobs.store.lost

function readDismissed(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function writeDismissed(ids: readonly string[]) {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids.slice(-KEPT_DISMISSED_IDS)))
  } catch {
    return
  }
}

let view: AgentJobsView = { jobs: [], lostIds: [], loaded: false, serverError: null, dismissedIds: readDismissed() }
const listeners = new Set<() => void>()
let pollTimer: number | null = null
let loadStarted = false

function setView(next: Partial<AgentJobsView>) {
  view = { ...view, ...next }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function schedulePoll(delayMs: number) {
  if (pollTimer !== null) window.clearTimeout(pollTimer)
  pollTimer = window.setTimeout(() => {
    pollTimer = null
    void refreshAgentJobs()
  }, delayMs)
}

async function request(route: string, init?: RequestInit): Promise<Record<string, unknown>> {
  let response: Response
  try {
    response = await fetch(`${AGENT_JOB_BASE}${route}`, { cache: 'no-store', ...init, headers: { ...localRequestHeaders(), ...init?.headers } })
  } catch {
    throw new Error(SERVER_DOWN_MESSAGE)
  }
  const body: unknown = await response.json().catch(() => null)
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  if (!response.ok) throw new Error(typeof record.message === 'string' ? record.message : m.jobs.store.requestFailed)
  return record
}

export async function loadVideoSettings(signal?: AbortSignal): Promise<VideoSettings> {
  const response = await request(AGENT_JOB_ROUTES.settings, { signal })
  const settings = parseVideoSettings(response.settings)
  if (settings === null) throw new Error(m.jobs.settings.loadFailed)
  return settings
}

export async function saveVideoSettings(settings: VideoSettings): Promise<void> {
  await request(AGENT_JOB_ROUTES.settings, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })
}

async function postJob(route: string, body: object): Promise<AgentJob> {
  const record = await request(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const job = record.job as AgentJob | null | undefined
  if (job === null || job === undefined) throw new Error(m.jobs.store.noJob)
  return job
}

function withJob(jobs: readonly AgentJob[], job: AgentJob): AgentJob[] {
  return jobs.some((item) => item.id === job.id) ? jobs.map((item) => (item.id === job.id ? job : item)) : [job, ...jobs]
}

function reloadPage() {
  window.location.reload()
}

function announceEnd(job: AgentJob) {
  const options = { description: `${job.label}. ${job.message}`, duration: 20000, action: { label: m.jobs.store.refresh, onClick: reloadPage } }
  if (job.status === 'done' && job.warning !== null) toast.warning(m.jobs.store.doneWithWarning, { ...options, description: `${job.label}. ${job.warning}` })
  else if (job.status === 'done') toast.success(m.jobs.store.done, options)
  else if (job.status === 'cancelled') toast.info(m.jobs.store.cancelled, options)
  else toast.error(m.jobs.store.failed, options)
}

export async function refreshAgentJobs(): Promise<void> {
  const previous = view.jobs
  try {
    const record = await request(AGENT_JOB_ROUTES.jobs)
    const jobs = Array.isArray(record.jobs) ? (record.jobs as AgentJob[]) : []
    const serverIds = new Set(jobs.map((job) => job.id))
    const lost = previous
      .filter((job) => !serverIds.has(job.id) && (isActiveStatus(job.status) || view.lostIds.includes(job.id)))
      .map((job) => ({ ...job, status: 'failed' as const, message: LOST_MESSAGE }))
    for (const job of jobs) {
      const before = previous.find((item) => item.id === job.id)
      if (before !== undefined && isActiveStatus(before.status) && !isActiveStatus(job.status)) announceEnd(job)
    }
    setView({ jobs: [...jobs, ...lost], lostIds: lost.map((job) => job.id), loaded: true, serverError: null })
    if (jobs.some((job) => isActiveStatus(job.status))) schedulePoll(POLL_MS)
  } catch (error) {
    setView({ loaded: true, serverError: error instanceof Error ? error.message : SERVER_DOWN_MESSAGE })
    if (previous.some((job) => isActiveStatus(job.status))) schedulePoll(RETRY_MS)
  }
}

export function loadAgentJobsOnce() {
  if (loadStarted) return
  loadStarted = true
  void refreshAgentJobs()
}

export async function startAgentJob(jobRequest: AgentJobRequest): Promise<AgentJob> {
  const job = await postJob(AGENT_JOB_ROUTES.start, jobRequest)
  setView({ jobs: withJob(view.jobs, job), loaded: true, serverError: null })
  schedulePoll(POLL_MS)
  return job
}

export async function cancelAgentJob(id: string): Promise<void> {
  try {
    const job = await postJob(AGENT_JOB_ROUTES.cancel, { id })
    setView({ jobs: withJob(view.jobs, job), serverError: null })
    schedulePoll(POLL_MS)
  } catch (error) {
    toast.error(error instanceof Error ? error.message : m.jobs.store.cancelFailed)
    void refreshAgentJobs()
  }
}

export function dismissAgentJob(id: string) {
  const dismissedIds = [...view.dismissedIds.filter((item) => item !== id), id]
  writeDismissed(dismissedIds)
  const lost = view.lostIds.includes(id)
  setView({
    dismissedIds,
    jobs: lost ? view.jobs.filter((job) => job.id !== id) : view.jobs,
    lostIds: lost ? view.lostIds.filter((item) => item !== id) : view.lostIds,
  })
}

export function useAgentJobs(): AgentJobsView {
  return useSyncExternalStore(
    subscribe,
    () => view,
    () => view,
  )
}
