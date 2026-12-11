import type { Messages } from '../types'

type PluralForms = readonly [one: string, few: string, many: string]

function serbianPlural(count: number, forms: PluralForms): string {
  const lastDigit = count % 10
  const lastTwoDigits = count % 100
  if (lastDigit === 1 && lastTwoDigits !== 11) return forms[0]
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return forms[1]
  return forms[2]
}

function serbianCount(forms: PluralForms) {
  return (count: number) => `${count} ${serbianPlural(count, forms)}`
}

function englishCount(one: string, other: string) {
  return (count: number) => `${count} ${count === 1 ? one : other}`
}

export const sr = {
  languageName: 'Srpski',
  languageLabel: 'Jezik',
  unknownDate: 'nepoznat datum',
  months: 'jan,feb,mar,apr,maj,jun,jul,avg,sep,okt,nov,dec',
  dateFormat: (day: number, month: string, year: number) => `${day}. ${month} ${year}.`,
  monthYearFormat: (month: string, year: number) => `${month} ${year}.`,
  counts: {
    videos: serbianCount(['video', 'videa', 'videa']),
    insights: serbianCount(['saznanje', 'saznanja', 'saznanja']),
    topics: serbianCount(['tema', 'teme', 'tema']),
    notes: serbianCount(['beleška', 'beleške', 'beleški']),
    proposals: serbianCount(['predlog', 'predloga', 'predloga']),
    matches: serbianCount(['pogodak', 'pogotka', 'pogodaka']),
  },
}

export const en: Messages<typeof sr> = {
  languageName: 'English',
  languageLabel: 'Language',
  unknownDate: 'unknown date',
  months: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
  dateFormat: (day, month, year) => `${month} ${day}, ${year}`,
  monthYearFormat: (month, year) => `${month} ${year}`,
  counts: {
    videos: englishCount('video', 'videos'),
    insights: englishCount('insight', 'insights'),
    topics: englishCount('topic', 'topics'),
    notes: englishCount('note', 'notes'),
    proposals: englishCount('proposal', 'proposals'),
    matches: englishCount('match', 'matches'),
  },
}
