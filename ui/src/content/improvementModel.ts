import { videoSlugFromRepoLink } from './links'
import {
  PROPOSAL_STATUSES,
  normalizeLines,
  parseProposalStatus,
  parseTicket,
  readProposalFields,
  scanProject,
  type FieldKey,
  type ProposalStatus,
  type ProposalTicket,
} from './proposalBlocks'
import type { ProjectConfig } from './projectConfig'
import { foldForSearch, stripMarkdown } from './text'
import { BENEFIT_SPELLINGS, findBySpelling, spellingsOf } from './vocabulary'

export { PROPOSAL_STATUSES, type ProposalStatus, type ProposalTicket }
export type ProposalBenefit = 'visoka' | 'srednja' | 'niska'
export type ProposalCost = 'S' | 'M' | 'L'

export interface ProcessedNote {
  folder: string
  date: string
}

export interface Proposal {
  id: string
  projectKey: string
  title: string
  status: ProposalStatus | null
  statusRaw: string
  ticket: ProposalTicket | null
  decision: string
  benefit: ProposalBenefit | null
  benefitRaw: string
  benefitReason: string
  cost: ProposalCost | null
  costRaw: string
  currentState: string
  proposal: string
  sources: string
  risk: string
  videoSlugs: string[]
  createdDate: string | null
  text: string
}

export interface ImprovementProject {
  key: string
  title: string
  url: string | null
  tracker: string
  path: string
  processedNotes: ProcessedNote[]
  proposals: Proposal[]
}

const BENEFIT_ORDER: Record<ProposalBenefit, number> = { visoka: 0, srednja: 1, niska: 2 }
const COST_ORDER: Record<ProposalCost, number> = { S: 0, M: 1, L: 2 }

const BENEFIT_WORDS = Object.values(BENEFIT_SPELLINGS).flatMap(spellingsOf).join('|')
const BENEFIT_PATTERN = new RegExp(`^[\`*]*(${BENEFIT_WORDS})[\`*]*\\b[\\s.:,;–—-]*(.*)$`, 'is')

function parseBenefit(raw: string): { level: ProposalBenefit | null; reason: string } {
  const match = BENEFIT_PATTERN.exec(raw.trim())
  const level = match ? findBySpelling(BENEFIT_SPELLINGS, match[1] ?? '') : null
  if (!match || level === null) return { level: null, reason: raw }
  return { level, reason: (match[2] ?? '').trim() }
}

function parseCost(raw: string): ProposalCost | null {
  const match = /^[`*]*([SML])[`*]*(?:\b|$)/.exec(raw.trim())
  return (match?.[1] as ProposalCost | undefined) ?? null
}

const LINK_PATTERN = /\[[^\]]*\]\(([^)\s]+)[^)]*\)/g

function linkedVideoSlugs(path: string, markdown: string): string[] {
  const slugs: string[] = []
  for (const match of markdown.matchAll(LINK_PATTERN)) {
    const slug = videoSlugFromRepoLink(path, match[1] ?? '')
    if (slug && !slugs.includes(slug)) slugs.push(slug)
  }
  return slugs
}

function parseProposal(projectKey: string, path: string, id: string, title: string, lines: string[]): Proposal {
  const fields = readProposalFields(lines)
  const read = (key: FieldKey) => fields.get(key) ?? ''
  const benefit = parseBenefit(read('benefit'))
  const sources = read('sources')
  const currentState = read('currentState')
  const proposal = read('proposal')
  const risk = read('risk')
  const plainTitle = stripMarkdown(title)
  return {
    id,
    projectKey,
    title: plainTitle,
    status: parseProposalStatus(read('status')),
    statusRaw: read('status'),
    ticket: parseTicket(read('ticket')),
    decision: read('decision'),
    benefit: benefit.level,
    benefitRaw: read('benefit'),
    benefitReason: benefit.reason,
    cost: parseCost(read('cost')),
    costRaw: read('cost'),
    currentState,
    proposal,
    sources,
    risk,
    videoSlugs: linkedVideoSlugs(path, sources),
    createdDate: null,
    text: stripMarkdown([benefit.reason, currentState, proposal, sources, risk].join('\n\n')),
  }
}

function parseProcessedNotes(lines: string[]): ProcessedNote[] {
  const notes: ProcessedNote[] = []
  for (const line of lines) {
    if (!line.trim().startsWith('|')) continue
    const cells = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim().replace(/^`|`$/g, ''))
    const [folder = '', date = ''] = cells
    if (folder === '' || /^-+$/.test(folder) || foldForSearch(folder) === 'video') continue
    notes.push({ folder, date })
  }
  return notes
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function earliestProcessedDate(videoSlugs: readonly string[], processedNotes: readonly ProcessedNote[]): string | null {
  const dates = processedNotes
    .filter((note) => videoSlugs.includes(note.folder) && ISO_DATE.test(note.date))
    .map((note) => note.date)
    .sort()
  return dates[0] ?? null
}

function compareProposals(first: Proposal, second: Proposal): number {
  const benefit = (first.benefit ? BENEFIT_ORDER[first.benefit] : 3) - (second.benefit ? BENEFIT_ORDER[second.benefit] : 3)
  if (benefit !== 0) return benefit
  return (first.cost ? COST_ORDER[first.cost] : 3) - (second.cost ? COST_ORDER[second.cost] : 3)
}

export function parseImprovementProject(key: string, source: string): ImprovementProject {
  const path = `improvements/${key}.md`
  const lines = normalizeLines(source)
  const heading = lines.map((line) => /^#\s+(.+)$/.exec(line)?.[1]).find((text) => text !== undefined)
  const title = heading ? stripMarkdown(heading).replace(/^(Poboljšanja|Improvements):\s*/i, '') : key

  const { processedLines, blocks } = scanProject(lines)
  const processedNotes = parseProcessedNotes(processedLines)
  const proposals = blocks
    .map((block) => parseProposal(key, path, block.id, block.title, block.lines))
    .map((proposal) => ({ ...proposal, createdDate: earliestProcessedDate(proposal.videoSlugs, processedNotes) }))
    .sort(compareProposals)

  return { key, title, url: null, tracker: '', path, processedNotes, proposals }
}

function withConfig(project: ImprovementProject, config: ProjectConfig): ImprovementProject {
  return { ...project, title: config.name, url: config.url, tracker: config.tracker }
}

function emptyProject(config: ProjectConfig): ImprovementProject {
  return { key: config.key, title: config.name, url: config.url, tracker: config.tracker, path: `improvements/${config.key}.md`, processedNotes: [], proposals: [] }
}

export function buildImprovementProjects(sources: ReadonlyMap<string, string>, configured: readonly ProjectConfig[] = []): ImprovementProject[] {
  const fromFiles = new Map<string, ImprovementProject>()
  for (const [path, source] of sources) {
    const key = /^improvements\/([^/]+)\.md$/.exec(path)?.[1]
    if (!key || key.toLowerCase() === 'readme') continue
    fromFiles.set(key, parseImprovementProject(key, source))
  }
  const ordered = configured.map((config) => withConfig(fromFiles.get(config.key) ?? emptyProject(config), config))
  const configuredKeys = new Set(configured.map((config) => config.key))
  const unconfigured = [...fromFiles.values()]
    .filter((project) => !configuredKeys.has(project.key))
    .sort((first, second) => first.title.localeCompare(second.title, 'sr'))
  return [...ordered, ...unconfigured]
}

export function ticketOrderText(proposal: Pick<Proposal, 'title' | 'projectKey'>, tracker: string): string {
  return `Make a ticket for the proposal "${proposal.title}" for the project ${proposal.projectKey}. The proposal is in the file improvements/${proposal.projectKey}.md in Alexandria. The ticket tracker of the project is "${tracker}". Use the skill extract-improvements, section "Ticket for a proposal".`
}
