import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const DATA_DIR_ENV = 'ALEXANDRIA_DATA_DIR'
export const DEFAULT_DATA_FOLDER = 'data'
export const DATA_FOLDERS = ['videos', 'topics', 'improvements'] as const

export const uiRoot = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(uiRoot, '..')

export function resolveDataRoot(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env[DATA_DIR_ENV]?.trim()
  if (configured === undefined || configured === '') return path.join(repoRoot, DEFAULT_DATA_FOLDER)
  return path.resolve(repoRoot, configured)
}

export function isInsideFolder(folder: string, target: string): boolean {
  const relative = path.relative(path.resolve(folder), path.resolve(target))
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}
