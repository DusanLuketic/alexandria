import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { SETTINGS_FILE, parseLibrarySettings, type LibrarySettings } from './src/content/librarySettings.ts'

export async function readLibrarySettings(dataRoot: string): Promise<LibrarySettings> {
  return parseLibrarySettings(await readFile(path.join(dataRoot, SETTINGS_FILE), 'utf8').catch(() => undefined))
}
