const SPECIAL_LETTERS: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  ß: 's',
  æ: 'a',
  Æ: 'A',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
}

function foldCharacter(character: string): string {
  const special = SPECIAL_LETTERS[character]
  if (special) return special
  const stripped = character.normalize('NFD').replace(/\p{M}+/gu, '')
  return stripped.length === 1 ? stripped : character
}

export function foldDiacritics(text: string): string {
  let folded = ''
  for (const character of text) folded += foldCharacter(character)
  return folded
}

export function foldForSearch(text: string): string {
  return foldDiacritics(text).toLowerCase()
}

export function slugify(text: string): string {
  return foldForSearch(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export interface CalendarDate {
  year: number
  month: number
  day: number
}

export function parseIsoDate(value: string | undefined): CalendarDate | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return null
  const [, year, month, day] = match
  const parsed = { year: Number(year), month: Number(month), day: Number(day) }
  if (parsed.month < 1 || parsed.month > 12 || parsed.day < 1 || parsed.day > 31) return null
  return parsed
}

export function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/`\[[^\]]*\]`/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function firstSentences(text: string, count: number): string {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["”“»]?|$)/g)
  if (!sentences) return text
  return sentences.slice(0, count).join('').trim()
}
