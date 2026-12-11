import { useSyncExternalStore } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const STORAGE_KEY = 'alexandria-tema'
const DARK_QUERY = '(prefers-color-scheme: dark)'
const DEFAULT_PREFERENCE: ThemePreference = 'dark'
const listeners = new Set<() => void>()

export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#f4f5f2',
  dark: '#15191e',
}

function isPreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return isPreference(stored) ? stored : DEFAULT_PREFERENCE
  } catch {
    return DEFAULT_PREFERENCE
  }
}

function resolve(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
  return preference
}

let currentPreference: ThemePreference = typeof window === 'undefined' ? DEFAULT_PREFERENCE : readStoredPreference()

function applyTheme() {
  const resolved = resolve(currentPreference)
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = THEME_COLORS[resolved]
  }
}

function notify() {
  applyTheme()
  for (const listener of listeners) listener()
}

export function setThemePreference(preference: ThemePreference) {
  currentPreference = preference
  try {
    window.localStorage.setItem(STORAGE_KEY, preference)
  } catch {
    currentPreference = preference
  }
  notify()
}

export function initTheme() {
  applyTheme()
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    if (currentPreference === 'system') notify()
  })
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return
    currentPreference = readStoredPreference()
    notify()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot(): string {
  return `${currentPreference}:${resolve(currentPreference)}`
}

export function useTheme(): { preference: ThemePreference; resolved: ResolvedTheme } {
  const value = useSyncExternalStore(subscribe, snapshot, () => `${DEFAULT_PREFERENCE}:dark`)
  const [preference, resolved] = value.split(':') as [ThemePreference, ResolvedTheme]
  return { preference, resolved }
}
