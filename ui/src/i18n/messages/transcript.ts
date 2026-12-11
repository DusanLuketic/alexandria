import type { Messages } from '../types'

export const sr = {
  title: 'Transkript',
  playFromHere: (label: string) => `${label}: pusti od ovog trenutka`,
  openOnYoutubeAt: (label: string) => `Otvori na YouTube od ${label}`,
  playHere: 'Pusti ovde (Ctrl+klik: YouTube)',
  openOnYoutube: 'Otvori na YouTube',
  loading: 'Učitavam transkript',
  searchPlaceholder: 'Traži u transkriptu',
  matchPosition: (position: number, total: number, matchesLabel: string) => `${position} od ${total} ${matchesLabel}`,
  matchesLabel: (count: number) => {
    const lastDigit = count % 10
    const lastTwoDigits = count % 100
    if (lastDigit === 1 && lastTwoDigits !== 11) return 'pogodak'
    if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return 'pogotka'
    return 'pogodaka'
  },
  noMatches: 'Nema pogodaka',
  lineCount: (count: number) => `${count} redova`,
  follow: 'Prati video',
  previousMatch: 'Prethodni pogodak',
  nextMatch: 'Sledeći pogodak',
  linesLabel: 'Redovi transkripta',
  noTimedLines: 'Transkript nema redove sa vremenom.',
  downloaded: (date: string) => `preuzet ${date}`,
  noteSummary: 'Napomena o transkriptu',
  close: 'Zatvori transkript',
  loadFailed: 'Transkript nije učitan',
  retry: 'Pokušaj ponovo',
  missingTitle: 'Nema transkripta',
  missingDescription: 'Za ovaj video još nismo sačuvali transkript.',
}

export const en: Messages<typeof sr> = {
  title: 'Transcript',
  playFromHere: (label) => `${label}: play from this moment`,
  openOnYoutubeAt: (label) => `Open on YouTube at ${label}`,
  playHere: 'Play here (Ctrl+click: YouTube)',
  openOnYoutube: 'Open on YouTube',
  loading: 'Loading the transcript',
  searchPlaceholder: 'Search the transcript',
  matchPosition: (position, total, matchesLabel) => `${position} of ${total} ${matchesLabel}`,
  matchesLabel: (count) => (count === 1 ? 'match' : 'matches'),
  noMatches: 'No matches',
  lineCount: (count) => `${count} lines`,
  follow: 'Follow the video',
  previousMatch: 'Previous match',
  nextMatch: 'Next match',
  linesLabel: 'Transcript lines',
  noTimedLines: 'The transcript has no timed lines.',
  downloaded: (date) => `downloaded ${date}`,
  noteSummary: 'Transcript note',
  close: 'Close the transcript',
  loadFailed: 'The transcript did not load',
  retry: 'Try again',
  missingTitle: 'No transcript',
  missingDescription: 'We have not saved a transcript for this video yet.',
}
