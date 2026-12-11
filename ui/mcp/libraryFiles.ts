import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { buildImprovementProjects, type ImprovementProject } from '../src/content/improvementModel'
import { buildLibrary, type Library, type LibrarySources } from '../src/content/libraryModel'
import type { ProjectConfig } from '../src/content/projectConfig'
import { readProjectsConfig } from '../projectConfigFile.ts'
import { readVideoFolders } from '../videoFiles.ts'

export interface LibrarySnapshot {
  library: Library
  projects: ImprovementProject[]
  configuredProjects: ProjectConfig[]
  configErrors: string[]
  sources: LibrarySources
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
