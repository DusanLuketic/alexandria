import { DEFAULT_NOTE_LANGUAGE, isNoteLanguage, type NoteLanguage } from './vocabulary.ts'
import { DEFAULT_VIDEO_SETTINGS, parseVideoSettings, type VideoSettings } from './videoSettings.ts'

export const SETTINGS_FILE = 'settings.json'

export interface LibrarySettings {
  notesLanguage: NoteLanguage
  videoProcessing: VideoSettings
}

export function parseSettingsDocument(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null
  } catch {
    return null
  }
}

export function parseLibrarySettings(text: string | undefined): LibrarySettings {
  const settings = text === undefined ? null : parseSettingsDocument(text)
  return {
    notesLanguage: isNoteLanguage(settings?.notesLanguage) ? settings.notesLanguage : DEFAULT_NOTE_LANGUAGE,
    videoProcessing: parseVideoSettings(settings?.videoProcessing) ?? DEFAULT_VIDEO_SETTINGS,
  }
}
