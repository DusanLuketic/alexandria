import { useEffect, useSyncExternalStore } from 'react'
import { transcriptLoaders } from './sources'
import { parseTranscript, type ParsedTranscript } from './transcripts'

export type TranscriptState =
  | { status: 'idle' }
  | { status: 'missing' }
  | { status: 'loading' }
  | { status: 'ready'; transcript: ParsedTranscript }
  | { status: 'error'; message: string }

const IDLE: TranscriptState = { status: 'idle' }
const MISSING: TranscriptState = { status: 'missing' }
const states = new Map<string, TranscriptState>()
const pending = new Map<string, Promise<ParsedTranscript | null>>()
const listeners = new Set<() => void>()

function setState(slug: string, state: TranscriptState) {
  states.set(slug, state)
  for (const listener of listeners) listener()
}

function pathOf(slug: string) {
  return `videos/${slug}/transcript.md`
}

export function loadTranscript(slug: string, force = false): Promise<ParsedTranscript | null> {
  const existing = pending.get(slug)
  if (existing && !force) return existing
  const loader = transcriptLoaders.get(pathOf(slug))
  if (!loader) {
    setState(slug, MISSING)
    return Promise.resolve(null)
  }
  setState(slug, { status: 'loading' })
  const promise = loader()
    .then((source) => {
      const transcript = parseTranscript(source)
      setState(slug, { status: 'ready', transcript })
      return transcript
    })
    .catch((error: unknown) => {
      pending.delete(slug)
      const message = error instanceof Error ? error.message : String(error)
      setState(slug, { status: 'error', message })
      return null
    })
  pending.set(slug, promise)
  return promise
}

export function loadAllTranscripts(): Promise<Map<string, ParsedTranscript>> {
  const slugs = [...transcriptLoaders.keys()]
    .map((path) => /^videos\/([^/]+)\/transcript\.md$/.exec(path)?.[1])
    .filter((slug): slug is string => Boolean(slug) && !slug?.startsWith('_'))
  return Promise.all(slugs.map(async (slug) => [slug, await loadTranscript(slug)] as const)).then(
    (entries) => new Map(entries.filter((entry): entry is readonly [string, ParsedTranscript] => entry[1] !== null)),
  )
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTranscript(slug: string, enabled: boolean): TranscriptState {
  const state = useSyncExternalStore(
    subscribe,
    () => states.get(slug) ?? (transcriptLoaders.has(pathOf(slug)) ? IDLE : MISSING),
  )
  useEffect(() => {
    if (enabled && (states.get(slug) ?? IDLE).status === 'idle') void loadTranscript(slug)
  }, [enabled, slug])
  return state
}
