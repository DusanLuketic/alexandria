import { foldForSearch } from '@/content/text'
import type { ParsedQuery } from './query'

export interface TextSegment {
  text: string
  match: boolean
}

const WORD = /[\p{L}\p{N}']+/gu

interface WordMatcher {
  exact: Set<string>
  prefixes: string[]
}

function matcherFor(query: ParsedQuery, extraTerms: string[]): WordMatcher {
  const exact = new Set<string>(extraTerms.map((term) => foldForSearch(term)))
  const prefixes: string[] = []
  for (const term of query.terms) {
    const words = term.text.split(' ')
    words.forEach((word, index) => {
      if (term.prefix && index === words.length - 1) prefixes.push(word)
      else exact.add(word)
    })
  }
  return { exact, prefixes }
}

function isMatch(word: string, matcher: WordMatcher): boolean {
  const folded = foldForSearch(word)
  if (matcher.exact.has(folded)) return true
  return matcher.prefixes.some((prefix) => prefix.length >= 1 && folded.startsWith(prefix))
}

export function segmentText(text: string, query: ParsedQuery, extraTerms: string[] = []): TextSegment[] {
  if (query.isEmpty && extraTerms.length === 0) return [{ text, match: false }]
  const matcher = matcherFor(query, extraTerms)
  const segments: TextSegment[] = []
  let cursor = 0
  for (const found of text.matchAll(WORD)) {
    const start = found.index ?? 0
    const word = found[0]
    if (!isMatch(word, matcher)) continue
    if (start > cursor) segments.push({ text: text.slice(cursor, start), match: false })
    segments.push({ text: word, match: true })
    cursor = start + word.length
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false })
  return segments
}

export function snippetAround(text: string, query: ParsedQuery, extraTerms: string[] = [], radius = 90): string {
  if (text.length <= radius * 2) return text
  const matcher = matcherFor(query, extraTerms)
  let firstMatch = -1
  for (const found of text.matchAll(WORD)) {
    if (isMatch(found[0], matcher)) {
      firstMatch = found.index ?? 0
      break
    }
  }
  if (firstMatch < 0) return `${text.slice(0, radius * 2).trimEnd()}…`
  const start = Math.max(0, firstMatch - radius)
  const end = Math.min(text.length, firstMatch + radius)
  const spaceAfterStart = text.indexOf(' ', start)
  const alignedStart = start === 0 || spaceAfterStart < 0 || spaceAfterStart > firstMatch ? start : spaceAfterStart + 1
  const spaceBeforeEnd = text.lastIndexOf(' ', end)
  const alignedEnd = end === text.length || spaceBeforeEnd <= firstMatch ? end : spaceBeforeEnd
  const prefix = alignedStart > 0 ? '…' : ''
  const suffix = alignedEnd < text.length ? '…' : ''
  return `${prefix}${text.slice(alignedStart, alignedEnd).trim()}${suffix}`
}
