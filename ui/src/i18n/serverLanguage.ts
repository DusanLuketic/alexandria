export const UI_LANGUAGES = ['sr', 'en'] as const

export type UiLanguage = (typeof UI_LANGUAGES)[number]

export const LANGUAGE_HEADER = 'X-Alexandria-Language'

export const DEFAULT_SERVER_LANGUAGE: UiLanguage = 'en'

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && (UI_LANGUAGES as readonly string[]).includes(value)
}

export function languageFromHeader(value: string | string[] | undefined): UiLanguage {
  const raw = Array.isArray(value) ? value[0] : value
  return isUiLanguage(raw) ? raw : DEFAULT_SERVER_LANGUAGE
}
