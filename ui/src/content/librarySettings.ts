import { DEFAULT_NOTE_LANGUAGE, isNoteLanguage, type NoteLanguage } from './vocabulary.ts'

export const SETTINGS_FILE = 'settings.json'

export interface LibrarySettings {
  notesLanguage: NoteLanguage
}

export const DEFAULT_SETTINGS: LibrarySettings = { notesLanguage: DEFAULT_NOTE_LANGUAGE }

export function parseLibrarySettings(text: string | undefined): LibrarySettings {
  if (text === undefined || text.trim() === '') return DEFAULT_SETTINGS
  try {
    const parsed: unknown = JSON.parse(text)
    const language = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).notesLanguage : undefined
    return { notesLanguage: isNoteLanguage(language) ? language : DEFAULT_NOTE_LANGUAGE }
  } catch {
    return DEFAULT_SETTINGS
  }
}
