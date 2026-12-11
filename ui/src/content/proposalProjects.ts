import type { VideoArea } from './notes'
import { uiLanguage } from '../i18n/language'
import { parseProjectsConfig, projectKeysForArea as keysForArea, type ProjectConfig } from './projectConfig'
import { projectsConfigSource } from './sources'

const parsedConfig = parseProjectsConfig(projectsConfigSource, uiLanguage)

export const configuredProjects: readonly ProjectConfig[] = parsedConfig.config.projects

export const projectsConfigErrors: readonly string[] = parsedConfig.errors

export function projectKeysForArea(area: VideoArea): readonly string[] {
  return keysForArea(configuredProjects, area)
}

export function canExtractProposals(video: { note: unknown; area: VideoArea }): boolean {
  return video.note !== null && projectKeysForArea(video.area).length > 0
}
