import { readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { RequestError } from './localEndpoint.ts'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'
import {
  PROJECTS_FILE,
  buildProject,
  normalizeRepositoryUrl,
  parseProjectsConfig,
  serializeProjectsConfig,
  type ProjectConfig,
  type ProjectInput,
  type ProjectsConfigResult,
} from './src/content/projectConfig.ts'

export function projectsFilePath(dataRoot: string): string {
  return path.join(dataRoot, PROJECTS_FILE)
}

export async function readProjectsConfig(dataRoot: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): Promise<ProjectsConfigResult> {
  const text = await readFile(projectsFilePath(dataRoot), 'utf8').catch(() => undefined)
  return parseProjectsConfig(text, language)
}

async function writeProjects(dataRoot: string, projects: ProjectConfig[]) {
  const file = projectsFilePath(dataRoot)
  const temporary = `${file}.${process.pid}.tmp`
  await writeFile(temporary, serializeProjectsConfig({ projects }), 'utf8')
  await rename(temporary, file)
}

async function readValidProjects(dataRoot: string, language: UiLanguage): Promise<ProjectConfig[]> {
  const { config, errors } = await readProjectsConfig(dataRoot, language)
  if (errors.length > 0) throw new RequestError(409, serverMessagesFor(language).projects.fixBeforeChange(PROJECTS_FILE, errors.join(' ')))
  return config.projects
}

export interface ProjectChange {
  project: ProjectConfig
  created: boolean
}

export async function saveProject(dataRoot: string, input: ProjectInput, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): Promise<ProjectChange> {
  const projects = await readValidProjects(dataRoot, language)
  const url = normalizeRepositoryUrl(input.url)
  const index = projects.findIndex((project) => (input.key !== undefined ? project.key === input.key : project.url === url))
  const existing = index === -1 ? undefined : projects[index]
  const built = buildProject(input, existing, language)
  if (!built.ok) throw new RequestError(400, built.message)
  const clash = projects.find((project, position) => position !== index && (project.key === built.project.key || project.url === built.project.url))
  if (clash !== undefined) throw new RequestError(409, serverMessagesFor(language).projects.inUse(clash.key))
  const next = [...projects]
  if (index === -1) next.push(built.project)
  else next[index] = built.project
  await writeProjects(dataRoot, next)
  return { project: built.project, created: index === -1 }
}

export async function removeProject(dataRoot: string, key: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): Promise<ProjectConfig> {
  const projects = await readValidProjects(dataRoot, language)
  const project = projects.find((candidate) => candidate.key === key)
  if (project === undefined) throw new RequestError(404, serverMessagesFor(language).projects.notFound(key, PROJECTS_FILE))
  await writeProjects(
    dataRoot,
    projects.filter((candidate) => candidate.key !== key),
  )
  return project
}
