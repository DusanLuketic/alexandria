import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { RequestError } from './localEndpoint.ts'
import { SETTINGS_FILE, parseLibrarySettings, parseSettingsDocument, type LibrarySettings } from './src/content/librarySettings.ts'
import type { VideoSettings } from './src/content/videoSettings.ts'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import type { UiLanguage } from './src/i18n/serverLanguage.ts'

export async function readLibrarySettings(dataRoot: string): Promise<LibrarySettings> {
  return parseLibrarySettings(await readFile(path.join(dataRoot, SETTINGS_FILE), 'utf8').catch(() => undefined))
}

export async function saveLibraryVideoSettings(dataRoot: string, videoProcessing: VideoSettings, language: UiLanguage): Promise<void> {
  const settingsFile = path.join(dataRoot, SETTINGS_FILE)
  const text = await readFile(settingsFile, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  const settings = text === undefined ? {} : parseSettingsDocument(text)
  if (settings === null) throw new RequestError(409, serverMessagesFor(language).videoSettings.invalidFile)

  const temporary = `${settingsFile}.${randomUUID()}.tmp`
  await mkdir(dataRoot, { recursive: true })
  try {
    await writeFile(temporary, `${JSON.stringify({ ...settings, videoProcessing }, null, 2)}\n`, 'utf8')
    await rename(temporary, settingsFile)
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined)
  }
}
