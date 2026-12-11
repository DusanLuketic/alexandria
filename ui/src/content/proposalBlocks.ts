import { serverMessagesFor } from '../i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from '../i18n/serverLanguage.ts'
import { foldForSearch, slugify, stripMarkdown } from './text.ts'
import {
  DEFAULT_NOTE_LANGUAGE,
  NO_PROPOSALS_LINE,
  PROPOSAL_FIELD_SPELLINGS,
  PROPOSAL_FILE_SECTIONS,
  PROPOSAL_STATUS_SPELLINGS,
  findBySpelling,
  languageOfSpelling,
  matchesAny,
  spellingsOf,
  type NoteLanguage,
} from './vocabulary.ts'

export type ProposalStatus = 'predlog' | 'odobreno' | 'odbijeno' | 'urađeno'

export const PROPOSAL_STATUSES: ProposalStatus[] = ['predlog', 'odobreno', 'odbijeno', 'urađeno']

export const FINAL_STATUSES: readonly ProposalStatus[] = ['odbijeno', 'urađeno']

const NEXT_STATUSES: Readonly<Record<ProposalStatus, readonly ProposalStatus[]>> = {
  predlog: ['odobreno', 'odbijeno', 'urađeno'],
  odobreno: ['predlog', 'odbijeno', 'urađeno'],
  odbijeno: ['predlog', 'odobreno'],
  urađeno: ['predlog', 'odobreno'],
}

export const MAX_DECISION_LENGTH = 300

export const PROPOSAL_STATUS_ENDPOINT = '/__alexandria/improvements/status'

export const PROPOSAL_SYNC_ENDPOINT = '/__alexandria/improvements/sync'

const GITHUB_ISSUE_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+\/?$/i

export type FieldKey = keyof typeof PROPOSAL_FIELD_SPELLINGS

export const FIELD_LINE = /^[-*+]\s+\*\*([^*]+?):?\*\*:?\s*(.*)$/

const NO_PROPOSALS = spellingsOf(NO_PROPOSALS_LINE).map((line) => line.replace(/\.$/, ''))
const STATUS_LINE_PREFIX = /^([-*+]\s+\*\*[^*]+?:?\*\*:?\s*)/

export interface ProposalBlock {
  title: string
  id: string
  headingIndex: number
  endIndex: number
  lines: string[]
}

export interface ProjectScan {
  processedLines: string[]
  blocks: ProposalBlock[]
}

interface SourceLine {
  text: string
  eol: string
}

export function isProposalStatus(value: unknown): value is ProposalStatus {
  return typeof value === 'string' && (PROPOSAL_STATUSES as string[]).includes(value)
}

export function fieldKeyOf(name: string): FieldKey | null {
  return findBySpelling(PROPOSAL_FIELD_SPELLINGS, name)
}

export function parseProposalStatus(raw: string): ProposalStatus | null {
  return findBySpelling(PROPOSAL_STATUS_SPELLINGS, raw.replace(/[`*.]/g, ''))
}

function isNoProposalsLine(line: string): boolean {
  return matchesAny(line.replace(/\.$/, ''), NO_PROPOSALS)
}

function sectionOf(heading: string): 'other' | 'processed' | 'proposals' {
  const kind = findBySpelling(PROPOSAL_FILE_SECTIONS, heading)
  if (kind !== null) return kind
  const folded = foldForSearch(heading)
  return folded.includes('obradene') || folded.includes('processed') ? 'processed' : 'other'
}

export function proposalFileLanguage(lines: readonly string[]): NoteLanguage {
  for (const line of lines) {
    const h2 = /^##\s+(.+)$/.exec(line)
    if (h2 === null) continue
    const language = languageOfSpelling(PROPOSAL_FILE_SECTIONS, stripMarkdown(h2[1] ?? ''))
    if (language !== null) return language
  }
  return DEFAULT_NOTE_LANGUAGE
}

export interface ProposalTicket {
  id: string
  url: string | null
}

const TICKET_LINK = /\[([^\]]+)\]\(([^)\s]+)[^)]*\)/

export function parseTicket(raw: string): ProposalTicket | null {
  const link = TICKET_LINK.exec(raw)
  if (link) {
    const url = link[2] ?? ''
    return { id: stripMarkdown(link[1] ?? ''), url: /^https?:\/\//i.test(url) ? url : null }
  }
  const id = stripMarkdown(raw)
  return id === '' ? null : { id, url: null }
}

export interface ProposalState {
  id: string
  title: string
  status: ProposalStatus | null
  ticket: ProposalTicket | null
  decision: string
}

export function readProposalStates(source: string): ProposalState[] {
  return scanProject(normalizeLines(source)).blocks.map((block) => {
    const fields = readProposalFields(block.lines)
    return {
      id: block.id,
      title: stripMarkdown(block.title),
      status: parseProposalStatus(fields.get('status') ?? ''),
      ticket: parseTicket(fields.get('ticket') ?? ''),
      decision: fields.get('decision') ?? '',
    }
  })
}

export const DEFAULT_VIEW_STATUS: ProposalStatus = 'predlog'

export function isShownByDefault(status: ProposalStatus | null): boolean {
  return status === null || status === DEFAULT_VIEW_STATUS
}

export function isFinalStatus(status: ProposalStatus | null): boolean {
  return status !== null && FINAL_STATUSES.includes(status)
}

export function allowedNextStatuses(current: ProposalStatus | null): readonly ProposalStatus[] {
  return current === null ? PROPOSAL_STATUSES : NEXT_STATUSES[current]
}

export function isTrackedTicketUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && GITHUB_ISSUE_URL.test(url)
}

export interface StatusChangeSubject {
  status: ProposalStatus | null
  ticketId: string | null
  ticketUrl: string | null
}

export type StatusCheck = { ok: true; changed: boolean } | { ok: false; message: string }

export function checkStatusChange(
  subject: StatusChangeSubject,
  next: ProposalStatus,
  reason: string,
  language: UiLanguage = DEFAULT_SERVER_LANGUAGE,
): StatusCheck {
  const messages = serverMessagesFor(language).proposals
  if (subject.status === next) return { ok: true, changed: false }
  if (isTrackedTicketUrl(subject.ticketUrl)) {
    const ticket = subject.ticketId ? ` ${subject.ticketId}` : ''
    return { ok: false, message: messages.followsTicket(ticket) }
  }
  const allowed = allowedNextStatuses(subject.status)
  if (!allowed.includes(next)) {
    return { ok: false, message: messages.transitionNotAllowed(subject.status ?? messages.noStatus, next, allowed.join(', ')) }
  }
  const trimmed = reason.trim()
  if (next === 'odbijeno' && trimmed === '') return { ok: false, message: messages.reasonRequired }
  if (/[\r\n]/.test(trimmed)) return { ok: false, message: messages.reasonOneLine }
  if (trimmed.length > MAX_DECISION_LENGTH) return { ok: false, message: messages.reasonTooLong(MAX_DECISION_LENGTH) }
  return { ok: true, changed: true }
}

export function decisionText(status: ProposalStatus, reason: string, today: string): string | null {
  if (!isFinalStatus(status)) return null
  const trimmed = reason.trim()
  return trimmed === '' ? today : `${today}. ${trimmed}`
}

function dedent(lines: string[]): string {
  const indents = lines.filter((line) => line.trim() !== '').map((line) => /^\s*/.exec(line)?.[0].length ?? 0)
  const margin = indents.length > 0 ? Math.min(...indents) : 0
  return lines
    .map((line) => line.slice(margin))
    .join('\n')
    .trim()
}

export function readProposalFields(lines: string[]): Map<FieldKey, string> {
  const fields = new Map<FieldKey, string>()
  let currentKey: FieldKey | null = null
  let buffer: string[] = []
  const flush = () => {
    if (currentKey !== null && !fields.has(currentKey)) fields.set(currentKey, dedent(buffer))
    currentKey = null
    buffer = []
  }
  for (const line of lines) {
    const field = FIELD_LINE.exec(line)
    if (field) {
      flush()
      currentKey = fieldKeyOf(field[1] ?? '')
      buffer = [field[2] ?? '']
      continue
    }
    if (currentKey !== null && (line.trim() === '' || /^\s+/.test(line))) buffer.push(line)
    else if (currentKey !== null) flush()
  }
  flush()
  return fields
}

export function normalizeLines(source: string): string[] {
  return source.replace(/\r\n?/g, '\n').split('\n')
}

function splitKeepingEndings(source: string): SourceLine[] {
  const lines: SourceLine[] = []
  const pattern = /([^\r\n]*)(\r\n|\n|\r|$)/g
  let match = pattern.exec(source)
  while (match !== null) {
    const [, text = '', eol = ''] = match
    lines.push({ text, eol })
    if (eol === '') break
    match = pattern.exec(source)
  }
  return lines
}

function uniqueId(base: string, used: Set<string>): string {
  const root = base || 'predlog'
  let candidate = root
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${root}-${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

export function scanProject(lines: string[]): ProjectScan {
  const processedLines: string[] = []
  const blocks: ProposalBlock[] = []
  const used = new Set<string>()
  let section: 'other' | 'processed' | 'proposals' = 'other'
  let fenced = false
  const closeCurrentBlock = (index: number) => {
    const last = blocks[blocks.length - 1]
    if (last && last.endIndex < 0) last.endIndex = index
  }
  lines.forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    const h2 = fenced ? null : /^##\s+(.+)$/.exec(line)
    if (h2) {
      closeCurrentBlock(index)
      section = sectionOf(stripMarkdown(h2[1] ?? ''))
      return
    }
    if (section === 'processed') processedLines.push(line)
    if (section !== 'proposals') return
    const h3 = fenced ? null : /^###\s+(.+)$/.exec(line)
    if (h3) {
      closeCurrentBlock(index)
      const title = h3[1] ?? ''
      blocks.push({ title, id: uniqueId(slugify(stripMarkdown(title)), used), headingIndex: index, endIndex: -1, lines: [] })
    } else if (blocks.length > 0 && !isNoProposalsLine(line)) {
      blocks[blocks.length - 1]?.lines.push(line)
    }
  })
  closeCurrentBlock(lines.length)
  return { processedLines, blocks }
}

export type StatusChange = { ok: true; content: string } | { ok: false; reason: 'not-found' }

function findBlock(sourceLines: SourceLine[], proposalId: string): ProposalBlock | undefined {
  return scanProject(sourceLines.map((line) => line.text)).blocks.find((candidate) => candidate.id === proposalId)
}

function fieldIndex(sourceLines: SourceLine[], block: ProposalBlock, key: FieldKey): number {
  for (let index = block.headingIndex + 1; index < block.endIndex; index += 1) {
    const field = FIELD_LINE.exec(sourceLines[index]?.text ?? '')
    if (field && fieldKeyOf(field[1] ?? '') === key) return index
  }
  return -1
}

function removeField(sourceLines: SourceLine[], block: ProposalBlock, key: FieldKey) {
  const start = fieldIndex(sourceLines, block, key)
  if (start < 0) return
  let end = start + 1
  while (end < block.endIndex && /^\s+\S/.test(sourceLines[end]?.text ?? '')) end += 1
  sourceLines.splice(start, end - start)
}

function lineEnding(sourceLines: SourceLine[], anchor: number): string {
  const line = sourceLines[anchor]
  const eol = line?.eol || dominantEnding(sourceLines)
  if (line && line.eol === '') line.eol = eol
  return eol
}

function setStatusLine(sourceLines: SourceLine[], block: ProposalBlock, status: ProposalStatus, language: NoteLanguage) {
  const existing = fieldIndex(sourceLines, block, 'status')
  const line = sourceLines[existing]
  const value = PROPOSAL_STATUS_SPELLINGS[status][language]
  if (line) {
    const prefix = STATUS_LINE_PREFIX.exec(line.text)?.[1] ?? ''
    line.text = `${prefix}${value}`
    return
  }
  let insertAt = block.headingIndex + 1
  while (insertAt < block.endIndex && (sourceLines[insertAt]?.text.trim() ?? '') === '') insertAt += 1
  if (insertAt >= block.endIndex) insertAt = block.headingIndex + 1
  sourceLines.splice(insertAt, 0, { text: `- **${PROPOSAL_FIELD_SPELLINGS.status[language]}:** ${value}`, eol: lineEnding(sourceLines, block.headingIndex) })
}

function insertDecision(sourceLines: SourceLine[], block: ProposalBlock, decision: string, language: NoteLanguage) {
  const anchor = Math.max(fieldIndex(sourceLines, block, 'status'), fieldIndex(sourceLines, block, 'ticket'))
  if (anchor < 0) return
  sourceLines.splice(anchor + 1, 0, { text: `- **${PROPOSAL_FIELD_SPELLINGS.decision[language]}:** ${decision}`, eol: lineEnding(sourceLines, anchor) })
}

export function writeProposalStatus(source: string, proposalId: string, status: ProposalStatus, decision: string | null): StatusChange {
  const sourceLines = splitKeepingEndings(source)
  const language = proposalFileLanguage(sourceLines.map((line) => line.text))
  const block = findBlock(sourceLines, proposalId)
  if (!block) return { ok: false, reason: 'not-found' }
  removeField(sourceLines, block, 'decision')

  const afterRemoval = findBlock(sourceLines, proposalId)
  if (!afterRemoval) return { ok: false, reason: 'not-found' }
  setStatusLine(sourceLines, afterRemoval, status, language)

  const afterStatus = findBlock(sourceLines, proposalId)
  if (decision !== null && afterStatus) insertDecision(sourceLines, afterStatus, decision, language)
  return { ok: true, content: joinLines(sourceLines) }
}

function dominantEnding(lines: SourceLine[]): string {
  return lines.find((line) => line.eol !== '')?.eol ?? '\n'
}

function joinLines(lines: SourceLine[]): string {
  return lines.map((line) => line.text + line.eol).join('')
}
