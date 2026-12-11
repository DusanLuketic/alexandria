import { parseIsoDate } from '@/content/text'
import { uiLanguage } from './language'
import * as app from './messages/app'
import * as common from './messages/common'
import * as components from './messages/components'
import * as errors from './messages/errors'
import * as improvements from './messages/improvements'
import * as jobs from './messages/jobs'
import * as player from './messages/player'
import * as proposals from './messages/proposals'
import * as search from './messages/search'
import * as topics from './messages/topics'
import * as transcript from './messages/transcript'
import * as video from './messages/video'
import * as videos from './messages/videos'
import { LANGUAGE_HEADER } from './serverLanguage'

const namespaces = { app, common, components, errors, improvements, jobs, player, proposals, search, topics, transcript, video, videos }

type Namespaces = typeof namespaces

type Dictionary = { [K in keyof Namespaces]: Namespaces[K]['sr'] }

function dictionaryFor(language: 'sr' | 'en'): Dictionary {
  return Object.fromEntries(Object.entries(namespaces).map(([name, messages]) => [name, messages[language]])) as Dictionary
}

export const m: Dictionary = dictionaryFor(uiLanguage)

export { setUiLanguage, uiLanguage } from './language'
export { UI_LANGUAGES, type UiLanguage } from './serverLanguage'

export const locale = uiLanguage === 'sr' ? 'sr-Latn' : 'en'

export function compareText(first: string, second: string): number {
  return first.localeCompare(second, locale)
}

const MONTHS = m.common.months.split(',')

export function formatDate(value: string | undefined): string {
  const date = parseIsoDate(value)
  if (!date) return m.common.unknownDate
  return m.common.dateFormat(date.day, MONTHS[date.month - 1] ?? '', date.year)
}

export function formatDayMonth(value: string | undefined): { day: string; monthYear: string } {
  const date = parseIsoDate(value)
  if (!date) return { day: '–', monthYear: '' }
  return { day: String(date.day), monthYear: m.common.monthYearFormat(MONTHS[date.month - 1] ?? '', date.year) }
}

export function localRequestHeaders(): Record<string, string> {
  return { [LANGUAGE_HEADER]: uiLanguage }
}
