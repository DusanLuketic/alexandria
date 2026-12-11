import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { buildImprovementProjects, type ImprovementProject } from '../src/content/improvementModel'
import { buildLibrary, type Library, type LibrarySources } from '../src/content/libraryModel'
import type { ProjectConfig } from '../src/content/projectConfig'
import { readProjectsConfig } from '../projectConfigFile.ts'

export interface LibrarySnapshot {
  library: Library
  projects: ImprovementProject[]
  configuredProjects: ProjectConfig[]
  configErrors: string[]
  sources: LibrarySources
}

async function isFile(target: string): Promise<boolean> {
  const info = await stat(target).catch(() => null)
  return info?.isFile() ?? false
}

async function readMarkdownFolder(root: string, folder: string): Promise<Map<string, string>> {
  const sources = new Map<string, string>()
  const entries = await readdir(path.join(root, folder), { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    sources.set(`${folder}/${entry.name}`, await readFile(path.join(root, folder, entry.name), 'utf8'))
  }
  return sources
}

async function readVideoFolders(root: string): Promise<Pick<LibrarySources, 'notes' | 'transcriptPaths'>> {
  const notes = new Map<string, string>()
  const transcriptPaths = new Set<string>()
  const entries = await readdir(path.join(root, 'videos'), { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const folder = path.join(root, 'videos', entry.name)
    const note = await readFile(path.join(folder, 'note.md'), 'utf8').catch(() => null)
    if (note !== null) notes.set(`videos/${entry.name}/note.md`, note)
    if (await isFile(path.join(folder, 'transcript.md'))) transcriptPaths.add(`videos/${entry.name}/transcript.md`)
  }
  return { notes, transcriptPaths }
}

export async function readLibrarySnapshot(root: string): Promise<LibrarySnapshot> {
  const [videoFiles, topics, improvements, projectsConfig] = await Promise.all([
    readVideoFolders(root),
    readMarkdownFolder(root, 'topics'),
    readMarkdownFolder(root, 'improvements'),
    readProjectsConfig(root),
  ])
  const sources: LibrarySources = { ...videoFiles, topics }
  const configuredProjects = projectsConfig.config.projects
  return {
    library: buildLibrary(sources),
    projects: buildImprovementProjects(improvements, configuredProjects),
    configuredProjects,
    configErrors: projectsConfig.errors,
    sources,
  }
}

export function readRepoFile(root: string, repoPath: string): Promise<string> {
  return readFile(path.join(root, ...repoPath.split('/')), 'utf8')
}
