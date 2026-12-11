import { isUiLanguage, type UiLanguage } from './serverLanguage'

const STORAGE_KEY = 'alexandria-language'
const SERBIAN_FAMILY = ['sr', 'hr', 'bs', 'cnr']

function storedLanguage(): UiLanguage | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isUiLanguage(value) ? value : null
  } catch {
    return null
  }
}

function browserLanguage(): UiLanguage {
  const preferred = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])
  const primary = (preferred[0] ?? '').toLowerCase().split('-')[0] ?? ''
  return SERBIAN_FAMILY.includes(primary) ? 'sr' : 'en'
}

export const uiLanguage: UiLanguage = storedLanguage() ?? browserLanguage()

export function setUiLanguage(language: UiLanguage) {
  if (language === uiLanguage) return
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    return
  }
  window.location.reload()
}
