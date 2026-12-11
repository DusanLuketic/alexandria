import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { listProjectKeys, localDate, resolveProjectFile } from './proposalStatusChange.ts'
import {
  decisionText,
  isTrackedTicketUrl,
  normalizeLines,
  proposalFileLanguage,
  readProposalStates,
  writeProposalStatus,
  type ProposalStatus,
} from './src/content/proposalBlocks.ts'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'

const GH_TIMEOUT_MS = 20_000
const REJECTED_REASONS: Readonly<Record<string, string>> = { NOT_PLANNED: 'not planned', DUPLICATE: 'duplicate' }

export interface IssueState {
  state: string
  stateReason: string
}

export type ReadIssue = (url: string) => Promise<IssueState>

export interface TicketStatus {
  status: ProposalStatus
  reason: string
}

export function statusFromIssue(issue: IssueState, ticketId: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): TicketStatus {
  const messages = serverMessagesFor(language).sync
  if (issue.state.toUpperCase() !== 'CLOSED') return { status: 'odobreno', reason: '' }
  const rejected = REJECTED_REASONS[issue.stateReason.toUpperCase()]
  if (rejected !== undefined) return { status: 'odbijeno', reason: messages.closedRejected(ticketId, rejected) }
  return { status: 'urađeno', reason: messages.closedDone(ticketId) }
}

export type TicketReadProblem = 'ghFailed' | 'ghInvalid'

export class TicketReadError extends Error {
  readonly problem: TicketReadProblem

  constructor(problem: TicketReadProblem) {
    super(serverMessagesFor().sync[problem])
    this.problem = problem
  }
}

export const readIssueWithGh: ReadIssue = (url) =>
  new Promise((resolve, reject) => {
    execFile('gh', ['issue', 'view', url, '--json', 'state,stateReason'], { timeout: GH_TIMEOUT_MS, windowsHide: true }, (error, stdout) => {
      if (error) {
        reject(new TicketReadError('ghFailed'))
        return
      }
      try {
        const parsed: unknown = JSON.parse(stdout)
        const record = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {}
        resolve({ state: String(record.state ?? ''), stateReason: String(record.stateReason ?? '') })
      } catch {
        reject(new TicketReadError('ghInvalid'))
      }
    })
  })

export interface SyncChange {
  project: string
  id: string
  title: string
  ticket: string
  from: ProposalStatus | null
  to: ProposalStatus
  decision: string | null
}

export interface SyncError {
  project: string
  id: string
  ticket: string
  message: string
}

export interface SyncReport {
  checked: number
  changes: SyncChange[]
  errors: SyncError[]
  written: boolean
}

export interface SyncOptions {
  projects?: string[]
  dryRun?: boolean
  readIssue?: ReadIssue
  today?: string
  language?: UiLanguage
}

function readErrorMessage(error: unknown, language: UiLanguage): string {
  const messages = serverMessagesFor(language).sync
  if (error instanceof TicketReadError) return messages[error.problem]
  return error instanceof Error ? error.message : messages.notRead
}

async function syncProject(proposalsFolder: string, project: string, options: Required<Omit<SyncOptions, 'projects'>>, report: SyncReport) {
  const file = await resolveProjectFile(proposalsFolder, project, options.language)
  const original = await readFile(file, 'utf8')
  const fileLanguage = proposalFileLanguage(normalizeLines(original))
  const tracked = readProposalStates(original).filter((proposal) => isTrackedTicketUrl(proposal.ticket?.url))
  const results = await Promise.all(
    tracked.map(async (proposal) => {
      const url = proposal.ticket?.url ?? ''
      const ticket = proposal.ticket?.id ?? url
      try {
        return { proposal, ticket, target: statusFromIssue(await options.readIssue(url), ticket, fileLanguage) }
      } catch (error) {
        report.errors.push({ project, id: proposal.id, ticket, message: readErrorMessage(error, options.language) })
        return null
      }
    }),
  )

  let content = original
  for (const result of results) {
    if (result === null) continue
    report.checked += 1
    const { proposal, ticket, target } = result
    if (proposal.status === target.status) continue
    const decision = decisionText(target.status, target.reason, options.today)
    const change = writeProposalStatus(content, proposal.id, target.status, decision)
    if (!change.ok) continue
    content = change.content
    report.changes.push({ project, id: proposal.id, title: proposal.title, ticket, from: proposal.status, to: target.status, decision })
  }
  if (!options.dryRun && content !== original) {
    await writeFile(file, content, 'utf8')
    report.written = true
  }
}

export async function syncProposalTickets(dataRoot: string, options: SyncOptions = {}): Promise<SyncReport> {
  const proposalsFolder = path.join(dataRoot, 'improvements')
  const projects = options.projects ?? (await listProjectKeys(proposalsFolder))
  const settings = {
    dryRun: options.dryRun ?? false,
    readIssue: options.readIssue ?? readIssueWithGh,
    today: options.today ?? localDate(),
    language: options.language ?? DEFAULT_SERVER_LANGUAGE,
  }
  const report: SyncReport = { checked: 0, changes: [], errors: [], written: false }
  for (const project of projects) await syncProject(proposalsFolder, project, settings, report)
  return report
}
