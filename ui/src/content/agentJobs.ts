import { serverMessagesFor, type ServerMessages } from '../i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from '../i18n/serverLanguage.ts'

export type AgentJobKind = 'video' | 'proposals' | 'remove-video' | 'ticket'

export type AgentJobStatus = 'running' | 'publishing' | 'done' | 'failed' | 'cancelled'

export function isActiveStatus(status: AgentJobStatus): boolean {
  return status === 'running' || status === 'publishing'
}

export type ProposalSource = { type: 'all' } | { type: 'video'; folder: string } | { type: 'topic'; topic: string }

export const VIDEO_AGENTS = { claude: 'Claude Code', codex: 'Codex' } as const
export type VideoAgent = keyof typeof VIDEO_AGENTS
export const DEFAULT_VIDEO_AGENT: VideoAgent = 'claude'

export function isVideoAgent(value: unknown): value is VideoAgent {
  return typeof value === 'string' && Object.hasOwn(VIDEO_AGENTS, value)
}

export type AgentJobRequest =
  | { kind: 'video'; url: string; agent: VideoAgent }
  | { kind: 'proposals'; projects: string[]; source: ProposalSource }
  | { kind: 'remove-video'; folder: string }
  | { kind: 'ticket'; project: string; proposalId: string }

export interface AgentJob {
  id: string
  kind: AgentJobKind
  label: string
  status: AgentJobStatus
  message: string
  startedAt: string
  endedAt: string | null
  exitCode: number | null
  warning: string | null
  tail: string[]
  logPath: string
}

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string }

export interface YoutubeVideoRef {
  id: string
  url: string
}

const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be'])
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const PROJECT_KEY = /^[a-z0-9-]+$/
const LIBRARY_NAME = /^[a-z0-9][a-z0-9-]*$/
const MAX_URL_LENGTH = 2048
const MAX_PROJECTS = 100
const YOUTUBE_PATH_PREFIXES = ['/shorts/', '/live/', '/embed/']

function fail<T>(message: string): Validation<T> {
  return { ok: false, message }
}

function videoIdFromUrl(parsed: URL): string | null {
  if (parsed.hostname === 'youtu.be') {
    const [, id = '', ...rest] = parsed.pathname.split('/')
    return rest.length === 0 ? id : null
  }
  if (parsed.pathname === '/watch') return parsed.searchParams.get('v')
  const prefix = YOUTUBE_PATH_PREFIXES.find((candidate) => parsed.pathname.startsWith(candidate))
  if (!prefix) return null
  const [id = '', ...rest] = parsed.pathname.slice(prefix.length).split('/')
  return rest.length === 0 || (rest.length === 1 && rest[0] === '') ? id : null
}

export function parseYoutubeUrl(input: unknown, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): Validation<YoutubeVideoRef> {
  const messages = serverMessagesFor(language).youtube
  if (typeof input !== 'string') return fail(messages.notText)
  const text = input.trim()
  if (text === '') return fail(messages.empty)
  if (text.length > MAX_URL_LENGTH) return fail(messages.tooLong)
  let parsed: URL
  try {
    parsed = new URL(text)
  } catch {
    return fail(messages.notUrl)
  }
  if (parsed.protocol !== 'https:') return fail(messages.notHttps)
  if (parsed.username !== '' || parsed.password !== '' || parsed.port !== '') return fail(messages.forbiddenParts)
  if (!YOUTUBE_HOSTS.has(parsed.hostname)) return fail(messages.wrongHost)
  const id = videoIdFromUrl(parsed)
  if (id === null || !VIDEO_ID.test(id)) return fail(messages.noVideoId)
  return { ok: true, value: { id, url: `https://www.youtube.com/watch?v=${id}` } }
}

export function isProjectKeyFormat(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_KEY.test(value) && value !== 'readme'
}

export function isLibraryNameFormat(value: unknown): value is string {
  return typeof value === 'string' && LIBRARY_NAME.test(value) && value !== 'readme'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseProjects(value: unknown, messages: ServerMessages['jobRequest']): Validation<string[]> {
  if (!Array.isArray(value) || value.length === 0) return fail(messages.selectProject)
  if (value.length > MAX_PROJECTS) return fail(messages.tooManyProjects)
  if (!value.every(isProjectKeyFormat)) return fail(messages.invalidProject)
  return { ok: true, value: [...new Set(value)] }
}

function parseSource(value: unknown, messages: ServerMessages['jobRequest']): Validation<ProposalSource> {
  if (!isRecord(value)) return fail(messages.noSource)
  if (value.type === 'all') return { ok: true, value: { type: 'all' } }
  if (value.type === 'video') {
    return isLibraryNameFormat(value.folder) ? { ok: true, value: { type: 'video', folder: value.folder } } : fail(messages.invalidVideoFolder)
  }
  if (value.type === 'topic') {
    return isLibraryNameFormat(value.topic) ? { ok: true, value: { type: 'topic', topic: value.topic } } : fail(messages.invalidTopic)
  }
  return fail(messages.invalidSource)
}

export function parseJobRequest(body: unknown, language: UiLanguage = DEFAULT_SERVER_LANGUAGE, defaultVideoAgent: VideoAgent = DEFAULT_VIDEO_AGENT): Validation<AgentJobRequest> {
  const messages = serverMessagesFor(language).jobRequest
  if (!isRecord(body)) return fail(serverMessagesFor(language).request.invalidBody)
  if (body.kind === 'video') {
    const video = parseYoutubeUrl(body.url, language)
    if (!video.ok) return video
    const agent = body.agent === undefined ? defaultVideoAgent : body.agent
    if (!isVideoAgent(agent)) return fail(messages.invalidVideoAgent)
    return { ok: true, value: { kind: 'video', url: video.value.url, agent } }
  }
  if (body.kind === 'proposals') {
    const projects = parseProjects(body.projects, messages)
    if (!projects.ok) return projects
    const source = parseSource(body.source, messages)
    if (!source.ok) return source
    return { ok: true, value: { kind: 'proposals', projects: projects.value, source: source.value } }
  }
  if (body.kind === 'remove-video') {
    return isLibraryNameFormat(body.folder) ? { ok: true, value: { kind: 'remove-video', folder: body.folder } } : fail(messages.invalidVideoFolder)
  }
  if (body.kind === 'ticket') {
    if (!isProjectKeyFormat(body.project)) return fail(messages.invalidProject)
    if (!isLibraryNameFormat(body.proposalId)) return fail(messages.invalidProposalId)
    return { ok: true, value: { kind: 'ticket', project: body.project, proposalId: body.proposalId } }
  }
  return fail(messages.invalidKind)
}

function sourceText(source: ProposalSource): string {
  if (source.type === 'video') return `the video videos/${source.folder}`
  if (source.type === 'topic') return `the topic topics/${source.topic}.md`
  return 'the whole Alexandria library'
}

export function videoOrderText(canonicalUrl: string): string {
  return `Process the video ${canonicalUrl} with the steps in the section "Processing a video" in AGENTS.md. Use Alexandria's watch skill at .agents/skills/watch/SKILL.md.`
}

export function proposalsOrderText(projects: string[], source: ProposalSource): string {
  return `Use the skill extract-improvements. Sources: ${sourceText(source)}. Projects: ${projects.join(', ')}.`
}

export function removeVideoOrderText(folder: string): string {
  return `Remove the video videos/${folder} from Alexandria with the steps in the section "Removing a video" in AGENTS.md.`
}

export function ticketJobOrderText(project: string, proposalId: string): string {
  return [
    `Make a ticket for the proposal with the ID ${proposalId} for the project ${project}.`,
    `The proposal is in the file improvements/${project}.md in the Alexandria library.`,
    'The ID is the proposal title converted to a slug.',
    'Use the skill extract-improvements, section "Ticket for a proposal".',
    'You work in the background and nobody answers questions.',
    'When you need a decision from the user, do not make the ticket: stop and write the question in your report.',
  ].join(' ')
}

export function orderText(request: AgentJobRequest): string {
  if (request.kind === 'video') return videoOrderText(request.url)
  if (request.kind === 'remove-video') return removeVideoOrderText(request.folder)
  if (request.kind === 'ticket') return ticketJobOrderText(request.project, request.proposalId)
  return proposalsOrderText(request.projects, request.source)
}

export function jobLabel(request: AgentJobRequest, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): string {
  const labels = serverMessagesFor(language).jobLabel
  if (request.kind === 'video') return labels.video(new URL(request.url).searchParams.get('v') ?? '')
  if (request.kind === 'remove-video') return labels.removeVideo(request.folder)
  if (request.kind === 'ticket') return labels.ticket(request.project, request.proposalId)
  return labels.proposals(request.projects.join(', '))
}
