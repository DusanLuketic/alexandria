import { useSyncExternalStore } from 'react'
import { library } from '@/content/library'
import { loadTranscript } from '@/content/transcriptStore'
import { transcriptLoaders } from '@/content/sources'
import type { TranscriptLine } from '@/content/transcripts'
import { matchesAll, normalizeForMatching, type ParsedQuery } from './query'

interface PreparedTranscript {
  slug: string
  lines: TranscriptLine[]
  normalizedLines: string[]
}

export interface TranscriptIndexStatus {
  status: 'idle' | 'loading' | 'ready'
  loaded: number
  total: number
  failed: number
}

export interface TranscriptHit {
  lineIndex: number
  seconds: number
}

export interface TranscriptVideoResult {
  slug: string
  hits: TranscriptHit[]
  lines: TranscriptLine[]
}

const WINDOW_SIZE = 3
const prepared = new Map<string, PreparedTranscript>()
const listeners = new Set<() => void>()

function transcriptSlugs(): string[] {
  return [...transcriptLoaders.keys()]
    .map((path) => /^videos\/([^/]+)\/transcript\.md$/.exec(path)?.[1])
    .filter((slug): slug is string => typeof slug === 'string' && !slug.startsWith('_'))
}

let status: TranscriptIndexStatus = { status: 'idle', loaded: 0, total: transcriptSlugs().length, failed: 0 }
let version = 0

function publish(next: TranscriptIndexStatus) {
  status = next
  version += 1
  for (const listener of listeners) listener()
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0))
}

let preparing: Promise<void> | null = null

export function prepareTranscriptIndex(): Promise<void> {
  if (preparing) return preparing
  const slugs = transcriptSlugs()
  publish({ status: 'loading', loaded: 0, total: slugs.length, failed: 0 })
  preparing = (async () => {
    let loaded = 0
    let failed = 0
    for (const slug of slugs) {
      const transcript = await loadTranscript(slug)
      if (transcript) {
        prepared.set(slug, {
          slug,
          lines: transcript.lines,
          normalizedLines: transcript.lines.map((line) => normalizeForMatching(line.text)),
        })
        loaded += 1
      } else {
        failed += 1
      }
      publish({ status: 'loading', loaded, total: slugs.length, failed })
      await yieldToBrowser()
    }
    publish({ status: 'ready', loaded, total: slugs.length, failed })
  })()
  return preparing
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTranscriptIndexStatus(): TranscriptIndexStatus & { version: number } {
  const current = useSyncExternalStore(subscribe, () => version)
  return { ...status, version: current }
}

function windowText(normalizedLines: string[], start: number): string {
  return ` ${normalizedLines.slice(start, start + WINDOW_SIZE).map((line) => line.trim()).join(' ')} `
}

export function findHitsInLines(lines: TranscriptLine[], normalizedLines: string[], query: ParsedQuery): TranscriptHit[] {
  if (query.isEmpty) return []
  const entry = { lines, normalizedLines }
  const hits: TranscriptHit[] = []
  let coveredUntil = -1
  for (let index = 0; index < entry.normalizedLines.length; index += 1) {
    const line = entry.lines[index]
    const normalized = entry.normalizedLines[index] ?? ''
    if (!line) continue
    const lineAlone = matchesAll(normalized, query)
    if (index <= coveredUntil && !lineAlone) continue
    const text = windowText(entry.normalizedLines, index)
    if (!lineAlone && !matchesAll(text, query)) continue
    const startsInFirstLine = query.terms.some((term) => {
      const offset = text.search(term.pattern)
      return offset >= 0 && offset < normalized.length - 1
    })
    if (!startsInFirstLine) continue
    hits.push({ lineIndex: index, seconds: line.seconds })
    coveredUntil = lineAlone ? index : index + WINDOW_SIZE - 1
  }
  return hits
}

export function searchTranscripts(query: ParsedQuery): TranscriptVideoResult[] {
  if (query.isEmpty) return []
  const results: TranscriptVideoResult[] = []
  for (const entry of prepared.values()) {
    const hits = findHitsInLines(entry.lines, entry.normalizedLines, query)
    if (hits.length > 0) results.push({ slug: entry.slug, hits, lines: entry.lines })
  }
  const order = new Map(library.videos.map((video, index) => [video.slug, index]))
  return results.sort(
    (first, second) => second.hits.length - first.hits.length || (order.get(first.slug) ?? 0) - (order.get(second.slug) ?? 0),
  )
}
