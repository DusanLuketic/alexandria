import { foldForSearch } from '@/content/text'

export interface QueryTerm {
  kind: 'word' | 'phrase'
  text: string
  prefix: boolean
  pattern: RegExp
}

export interface ParsedQuery {
  raw: string
  terms: QueryTerm[]
  words: string[]
  isEmpty: boolean
}

const WORD = /[\p{L}\p{N}']+/gu

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function normalizeForMatching(text: string): string {
  return ` ${foldForSearch(text).replace(/[^\p{L}\p{N}']+/gu, ' ').trim()} `
}

function wordsOf(text: string): string[] {
  return (foldForSearch(text).match(WORD) ?? []).filter((word) => word.length > 0)
}

function termPattern(words: string[], prefix: boolean): RegExp {
  const body = words.map(escapeRegExp).join(' ')
  return new RegExp(prefix ? ` ${body}` : ` ${body} `)
}

export function parseQuery(raw: string): ParsedQuery {
  const terms: QueryTerm[] = []
  const endsWithSpace = /\s$/.test(raw)
  const quoted = /"([^"]*)"?/g
  let remainder = ''
  let cursor = 0
  for (const match of raw.matchAll(quoted)) {
    remainder += `${raw.slice(cursor, match.index)} `
    cursor = (match.index ?? 0) + match[0].length
    const phraseWords = wordsOf(match[1] ?? '')
    if (phraseWords.length === 0) continue
    const isOpen = !match[0].endsWith('"') || match[0].length === 1
    terms.push({
      kind: 'phrase',
      text: phraseWords.join(' '),
      prefix: isOpen,
      pattern: termPattern(phraseWords, isOpen),
    })
  }
  remainder += raw.slice(cursor)
  const looseWords = wordsOf(remainder)
  const lastLooseIndex = looseWords.length - 1
  const rawEndsInLooseWord = !endsWithSpace && !/"\s*$/.test(raw)
  looseWords.forEach((word, index) => {
    const prefix = index === lastLooseIndex && rawEndsInLooseWord
    terms.push({ kind: 'word', text: word, prefix, pattern: termPattern([word], prefix) })
  })
  const words = terms.flatMap((term) => term.text.split(' '))
  const meaningful = terms.some((term) => term.text.replace(/'/g, '').length >= 2)
  return { raw, terms, words, isEmpty: !meaningful }
}

export function matchesAll(normalizedText: string, query: ParsedQuery): boolean {
  return query.terms.every((term) => term.pattern.test(normalizedText))
}

export function firstMatchOffset(normalizedText: string, query: ParsedQuery): number {
  let earliest = -1
  for (const term of query.terms) {
    const index = normalizedText.search(term.pattern)
    if (index >= 0 && (earliest < 0 || index < earliest)) earliest = index
  }
  return earliest
}
