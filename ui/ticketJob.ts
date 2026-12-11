import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { RequestError } from './localEndpoint.ts'
import { readProjectsConfig } from './projectConfigFile.ts'
import { resolveProjectFile } from './proposalStatusChange.ts'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'
import type { ProjectConfig } from './src/content/projectConfig.ts'
import { normalizeLines, parseProposalStatus, readProposalFields, scanProject } from './src/content/proposalBlocks.ts'

export async function assertProposalNeedsTicket(dataRoot: string, project: string, proposalId: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE) {
  const messages = serverMessagesFor(language).ticket
  if (((await configuredProject(dataRoot, project))?.tracker ?? '') === '') throw new RequestError(409, messages.noTracker)
  const projectFile = await resolveProjectFile(path.join(dataRoot, 'improvements'), project, language)
  const lines = normalizeLines(await readFile(projectFile, 'utf8'))
  const block = scanProject(lines).blocks.find((candidate) => candidate.id === proposalId)
  if (!block) throw new RequestError(404, messages.notInFile)
  const fields = readProposalFields(block.lines)
  if ((fields.get('ticket') ?? '').trim() !== '') throw new RequestError(409, messages.hasTicket)
  const status = parseProposalStatus(fields.get('status') ?? '')
  if (status === 'odbijeno') throw new RequestError(409, messages.rejected)
  if (status === 'urađeno') throw new RequestError(409, messages.done)
}

export async function configuredProject(dataRoot: string, project: string): Promise<ProjectConfig | undefined> {
  const { config } = await readProjectsConfig(dataRoot)
  return config.projects.find((candidate) => candidate.key === project)
}

export async function projectFolder(project: ProjectConfig | undefined): Promise<string | null> {
  if (project?.localPath === null || project?.localPath === undefined) return null
  const info = await stat(project.localPath).catch(() => null)
  return info?.isDirectory() ? project.localPath : null
}
