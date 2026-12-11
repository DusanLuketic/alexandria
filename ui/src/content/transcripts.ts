import { stripByteOrderMark } from './frontmatter'
import { foldForSearch } from './text'
import { parseTimestamp } from './timestamps'
import { TRANSCRIPT_META_KEYS } from './vocabulary'

export interface TranscriptLine {
  index: number
  seconds: number
  label: string
  text: string
}

export interface TranscriptMeta {
  label: string
  value: string
}

export interface ParsedTranscript {
  title?: string
  url?: string
  source?: string
  downloaded?: string
  note?: string
  meta: TranscriptMeta[]
  lines: TranscriptLine[]
  untimedText: string[]
}

const LINE_PATTERN = /^\s*\[((?:\d{1,2}:)?\d{1,2}:\d{2})\]\s?(.*)$/

export function parseTranscript(source: string): ParsedTranscript {
  const rows = stripByteOrderMark(source).replace(/\r\n?/g, '\n').split('\n')
  const meta: TranscriptMeta[] = []
  const lines: TranscriptLine[] = []
  const untimedText: string[] = []
  let title: string | undefined

  for (const row of rows) {
    const timed = LINE_PATTERN.exec(row)
    if (timed) {
      const seconds = parseTimestamp(timed[1] ?? '')
      if (seconds === null) continue
      lines.push({ index: lines.length, seconds, label: timed[1] ?? '', text: (timed[2] ?? '').trim() })
      continue
    }
    if (lines.length === 0) {
      const heading = /^#\s+(.+)$/.exec(row)
      if (heading) {
        const headingText = (heading[1] ?? '').trim()
        const titled = /^(?:transkript|transcript)\s*[:\-–—]\s*(.+)$/i.exec(headingText)
        if (titled?.[1]) title = titled[1].trim()
        continue
      }
      const metaRow = /^\s*[-*]\s+([^:]+):\s*(.+)$/.exec(row)
      if (metaRow) {
        meta.push({ label: (metaRow[1] ?? '').trim(), value: (metaRow[2] ?? '').trim() })
        continue
      }
    }
    const trimmed = row.trim()
    if (trimmed === '') continue
    const previous = lines[lines.length - 1]
    if (previous) previous.text = `${previous.text} ${trimmed}`.trim()
    else untimedText.push(trimmed)
  }

  const findMeta = (field: keyof typeof TRANSCRIPT_META_KEYS) =>
    meta.find((entry) => TRANSCRIPT_META_KEYS[field].some((needle) => foldForSearch(entry.label).includes(needle)))?.value

  return {
    title,
    url: findMeta('url'),
    source: findMeta('source'),
    downloaded: findMeta('downloaded'),
    note: findMeta('note'),
    meta,
    lines,
    untimedText,
  }
}

export function lineIndexAtOrBefore(lines: TranscriptLine[], seconds: number): number {
  if (lines.length === 0) return -1
  let low = 0
  let high = lines.length - 1
  let found = 0
  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    const line = lines[middle]
    if (line && line.seconds <= seconds) {
      found = middle
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  return found
}
