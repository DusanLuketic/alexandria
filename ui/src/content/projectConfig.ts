import { serverMessagesFor } from '../i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from '../i18n/serverLanguage.ts'
import { VIDEO_AREAS, type VideoArea } from './videoAreas.ts'
import { AREA_SPELLINGS, findBySpelling } from './vocabulary.ts'

export const PROJECTS_FILE = 'projects.json'

export interface ProjectConfig {
  key: string
  name: string
  url: string
  areas: VideoArea[]
  localPath: string | null
  description: string
  evidence: string[]
  notes: string
  tracker: string
}

export interface ProjectsConfig {
  projects: ProjectConfig[]
}

export interface ProjectsConfigResult {
  config: ProjectsConfig
  errors: string[]
}

export type ProjectInput = Partial<Omit<ProjectConfig, 'url'>> & { url: string }

const PROJECT_KEY = /^[a-z0-9][a-z0-9-]*$/
const MAX_TEXT_LENGTH = 2000
const MAX_EVIDENCE = 40

export function isProjectKey(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_KEY.test(value) && value !== 'readme'
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function scpStyleUrl(text: string): URL | null {
  const match = /^[\w.-]+@([\w.-]+):(.+)$/.exec(text)
  if (match === null) return null
  return new URL(`https://${match[1]}/${match[2]}`)
}

export function normalizeRepositoryUrl(input: string): string | null {
  const text = input.trim()
  if (text === '') return null
  let parsed: URL
  try {
    parsed = scpStyleUrl(text) ?? new URL(text)
  } catch {
    return null
  }
  if (parsed.protocol === 'ssh:' || parsed.protocol === 'git:' || parsed.protocol === 'http:') parsed = new URL(`https://${parsed.host}${parsed.pathname}`)
  if (parsed.protocol !== 'https:' || parsed.username !== '' || parsed.password !== '') return null
  const segments = parsed.pathname
    .replace(/\.git$/i, '')
    .split('/')
    .filter((segment) => segment !== '')
  if (segments.length < 2) return null
  return `https://${parsed.host.toLowerCase()}/${segments.join('/')}`
}

export function repositoryName(url: string): string {
  return url.split('/').at(-1) ?? url
}

export function projectKeyFromUrl(url: string): string {
  return slugify(repositoryName(url))
}

function textField(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : ''
}

function areasField(value: unknown): VideoArea[] | null {
  if (!Array.isArray(value)) return null
  const areas = value.map((area) => (typeof area === 'string' ? findBySpelling(AREA_SPELLINGS, area) : null)).filter((area) => area !== null)
  return areas.length === value.length ? [...new Set(areas)] : null
}

function evidenceField(value: unknown): string[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) return null
  return value.map((item) => item.trim()).filter((item) => item !== '').slice(0, MAX_EVIDENCE)
}

export function buildProject(
  input: ProjectInput,
  existing?: ProjectConfig,
  language: UiLanguage = DEFAULT_SERVER_LANGUAGE,
): { ok: true; project: ProjectConfig } | { ok: false; message: string } {
  const messages = serverMessagesFor(language).projects
  const url = normalizeRepositoryUrl(input.url)
  if (url === null) return { ok: false, message: messages.invalidUrl(input.url) }
  const key = input.key ?? existing?.key ?? projectKeyFromUrl(url)
  if (!isProjectKey(key)) return { ok: false, message: messages.invalidKey(key) }
  const areas = input.areas === undefined ? (existing?.areas ?? ['ai']) : areasField(input.areas)
  if (areas === null) return { ok: false, message: messages.invalidAreas(VIDEO_AREAS.map((area) => AREA_SPELLINGS[area].en).join(', ')) }
  const evidence = input.evidence === undefined ? (existing?.evidence ?? []) : evidenceField(input.evidence)
  if (evidence === null) return { ok: false, message: messages.invalidEvidence }
  const localPath = input.localPath === undefined ? (existing?.localPath ?? null) : textField(input.localPath) || null
  return {
    ok: true,
    project: {
      key,
      name: textField(input.name) || existing?.name || repositoryName(url),
      url,
      areas,
      localPath,
      description: input.description === undefined ? (existing?.description ?? '') : textField(input.description),
      evidence,
      notes: input.notes === undefined ? (existing?.notes ?? '') : textField(input.notes),
      tracker: input.tracker === undefined ? (existing?.tracker ?? '') : textField(input.tracker),
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseProjectsConfig(text: string | undefined, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): ProjectsConfigResult {
  const messages = serverMessagesFor(language).projects
  if (text === undefined || text.trim() === '') return { config: { projects: [] }, errors: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { config: { projects: [] }, errors: [messages.invalidJson(PROJECTS_FILE)] }
  }
  const entries = isRecord(parsed) && Array.isArray(parsed.projects) ? parsed.projects : null
  if (entries === null) return { config: { projects: [] }, errors: [messages.noList(PROJECTS_FILE)] }
  const projects: ProjectConfig[] = []
  const errors: string[] = []
  entries.forEach((entry, index) => {
    if (!isRecord(entry) || typeof entry.url !== 'string') {
      errors.push(messages.noUrl(index + 1))
      return
    }
    const built = buildProject({
      url: entry.url,
      key: typeof entry.key === 'string' ? entry.key : undefined,
      name: textField(entry.name),
      areas: entry.areas === undefined ? undefined : (entry.areas as VideoArea[]),
      localPath: typeof entry.localPath === 'string' ? entry.localPath : undefined,
      description: textField(entry.description),
      evidence: entry.evidence as string[] | undefined,
      notes: textField(entry.notes),
      tracker: textField(entry.tracker),
    }, undefined, language)
    if (!built.ok) errors.push(messages.entryError(index + 1, built.message))
    else if (projects.some((project) => project.key === built.project.key)) errors.push(messages.duplicateKey(built.project.key))
    else projects.push(built.project)
  })
  return { config: { projects }, errors }
}

export function serializeProjectsConfig(config: ProjectsConfig): string {
  const projects = config.projects.map((project) => ({
    key: project.key,
    name: project.name,
    url: project.url,
    areas: project.areas,
    ...(project.localPath === null ? {} : { localPath: project.localPath }),
    ...(project.description === '' ? {} : { description: project.description }),
    ...(project.evidence.length === 0 ? {} : { evidence: project.evidence }),
    ...(project.notes === '' ? {} : { notes: project.notes }),
    ...(project.tracker === '' ? {} : { tracker: project.tracker }),
  }))
  return `${JSON.stringify({ projects }, null, 2)}\n`
}

export function projectKeysForArea(projects: readonly ProjectConfig[], area: VideoArea): string[] {
  return projects.filter((project) => project.areas.includes(area)).map((project) => project.key)
}
