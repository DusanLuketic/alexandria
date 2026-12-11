import { readFile, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { RequestError } from './localEndpoint.ts'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'
import { checkStatusChange, decisionText, readProposalStates, writeProposalStatus, type ProposalStatus } from './src/content/proposalBlocks.ts'

const PROJECT_KEY = /^[a-z0-9-]+$/

export async function resolveProjectFile(proposalsFolder: string, project: unknown, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): Promise<string> {
  const messages = serverMessagesFor(language).proposals
  if (typeof project !== 'string' || !PROJECT_KEY.test(project) || project === 'readme') {
    throw new RequestError(400, messages.invalidProject)
  }
  const file = path.resolve(proposalsFolder, `${project}.md`)
  if (path.dirname(file) !== path.resolve(proposalsFolder)) throw new RequestError(400, messages.invalidProject)
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) throw new RequestError(404, messages.projectFileMissing)
  return file
}

export async function listProjectKeys(proposalsFolder: string): Promise<string[]> {
  const entries = await readdir(proposalsFolder, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name.slice(0, -'.md'.length))
    .filter((key) => PROJECT_KEY.test(key) && key !== 'readme')
    .sort()
}

export function localDate(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export interface StatusChangeRequest {
  project: string
  id: string
  status: ProposalStatus
  reason: string
}

export interface StatusChangeOutcome {
  project: string
  id: string
  title: string
  previousStatus: ProposalStatus | null
  status: ProposalStatus
  decision: string | null
  changed: boolean
}

export async function changeProposalStatus(
  proposalsFolder: string,
  request: StatusChangeRequest,
  { today = localDate(), language = DEFAULT_SERVER_LANGUAGE }: { today?: string; language?: UiLanguage } = {},
): Promise<StatusChangeOutcome> {
  const messages = serverMessagesFor(language).proposals
  const file = await resolveProjectFile(proposalsFolder, request.project, language)
  const source = await readFile(file, 'utf8')
  const proposal = readProposalStates(source).find((candidate) => candidate.id === request.id)
  if (proposal === undefined) throw new RequestError(404, messages.notFound(request.id, request.project))

  const check = checkStatusChange(
    { status: proposal.status, ticketId: proposal.ticket?.id ?? null, ticketUrl: proposal.ticket?.url ?? null },
    request.status,
    request.reason,
    language,
  )
  if (!check.ok) throw new RequestError(409, check.message)
  const outcome = { project: request.project, id: request.id, title: proposal.title, previousStatus: proposal.status, status: request.status }
  if (!check.changed) return { ...outcome, decision: proposal.decision || null, changed: false }

  const decision = decisionText(request.status, request.reason, today)
  const change = writeProposalStatus(source, request.id, request.status, decision)
  if (!change.ok) throw new RequestError(404, messages.notFound(request.id, request.project))
  if (change.content !== source) await writeFile(file, change.content, 'utf8')
  return { ...outcome, decision, changed: change.content !== source }
}
