import type { Messages } from '../types'

function serbianResults(count: number): string {
  const lastDigit = count % 10
  const lastTwoDigits = count % 100
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} rezultat`
  return `${count} rezultata`
}

export const sr = {
  title: 'Pretraga',
  pageTitle: (query: string) => `Pretraga: ${query}`,
  intro: 'Beleške, saznanja u temama i transkripti, na jednom mestu.',
  withoutNote: 'bez beleške',
  hints: {
    diacritics: 'Dijakritici nisu potrebni: „sustina“ nalazi „Suština“.',
    phrase: 'Navodnici traže tačnu frazu, na primer "software factory".',
    prefix: 'Poslednja reč se dopunjuje: „verif“ nalazi „verifikacija“ i „verification“.',
    captions: 'Fraza iz transkripta može da pređe preko dva ili tri reda titla.',
  },
  scopes: {
    all: 'Sve',
    notes: 'Beleške',
    topics: 'Teme',
    improvements: 'Poboljšanja',
    transcripts: 'Transkripti',
  },
  sections: {
    videos: 'Videi',
    notes: 'Iz beleški',
    topics: 'Teme i saznanja',
    improvements: 'Poboljšanja',
    transcripts: 'Transkripti',
  },
  showMore: (count: number) => `Prikaži još (${count})`,
  placeholder: 'Traži reč ili „tačnu frazu“',
  inputLabel: 'Pojam za pretragu',
  clear: 'Obriši pretragu',
  scopeLabel: 'Opseg pretrage',
  loadingTranscripts: (loaded: number, total: number) => `Učitavam transkripte… ${loaded} od ${total}`,
  resultCount: serbianResults,
  failedTranscripts: (count: number) => `, ${count} transkripta nije učitano`,
  emptyTitle: 'Upiši bar dva slova',
  emptyDescription: 'Pretraga radi bez dijakritika i nalazi frazu i preko reda titla.',
  noResultsTitle: (query: string) => `Nema rezultata za „${query}“`,
  otherScopeHasResults: 'Drugi opseg ima rezultate. Izaberi „Sve“.',
  tryShorter: 'Probaj kraći pojam ili druge reči.',
}

export const en: Messages<typeof sr> = {
  title: 'Search',
  pageTitle: (query) => `Search: ${query}`,
  intro: 'Notes, topic insights and transcripts, in one place.',
  withoutNote: 'no note',
  hints: {
    diacritics: 'Diacritics are not needed: “sustina” finds “Suština”.',
    phrase: 'Quotes search for an exact phrase, for example "software factory".',
    prefix: 'The last word is completed: “verif” finds “verification”.',
    captions: 'A transcript phrase can span two or three caption lines.',
  },
  scopes: {
    all: 'All',
    notes: 'Notes',
    topics: 'Topics',
    improvements: 'Improvements',
    transcripts: 'Transcripts',
  },
  sections: {
    videos: 'Videos',
    notes: 'From notes',
    topics: 'Topics and insights',
    improvements: 'Improvements',
    transcripts: 'Transcripts',
  },
  showMore: (count) => `Show more (${count})`,
  placeholder: 'Search a word or an “exact phrase”',
  inputLabel: 'Search term',
  clear: 'Clear the search',
  scopeLabel: 'Search scope',
  loadingTranscripts: (loaded, total) => `Loading transcripts… ${loaded} of ${total}`,
  resultCount: (count) => `${count} ${count === 1 ? 'result' : 'results'}`,
  failedTranscripts: (count) => `, ${count} ${count === 1 ? 'transcript' : 'transcripts'} failed to load`,
  emptyTitle: 'Type at least two letters',
  emptyDescription: 'Search ignores diacritics and finds a phrase across caption lines.',
  noResultsTitle: (query) => `No results for “${query}”`,
  otherScopeHasResults: 'Another scope has results. Pick “All”.',
  tryShorter: 'Try a shorter term or other words.',
}
