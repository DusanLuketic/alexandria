import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { ChevronDownIcon, ChevronUpIcon, LocateFixedIcon, RotateCwIcon, SearchIcon, XIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Toggle } from '@/components/ui/toggle'
import { loadTranscript, useTranscript } from '@/content/transcriptStore'
import { formatTimestamp, youtubeLinkAt } from '@/content/timestamps'
import { lineIndexAtOrBefore, type ParsedTranscript, type TranscriptLine } from '@/content/transcripts'
import { formatDate, m } from '@/i18n'
import { scrollBehavior, useDebouncedValue } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { Highlighted } from '@/search/Highlighted'
import { normalizeForMatching, parseQuery, type ParsedQuery } from '@/search/query'
import { findHitsInLines } from '@/search/transcriptSearch'

export interface TranscriptPlayback {
  available: boolean
  active: boolean
  isPlaying: boolean
  currentTime: number | null
  playAt: (seconds: number) => void
}

interface TranscriptPanelProps {
  slug: string
  youtubeUrl?: string
  selectedSeconds: number | null
  initialQuery?: string
  playback: TranscriptPlayback
  onClose?: () => void
  onSelectLine?: (seconds: number) => void
  className?: string
}

interface LineRowProps {
  line: TranscriptLine
  selected: boolean
  playing: boolean
  isCurrentMatch: boolean
  query: ParsedQuery
  youtubeUrl?: string
  canPlay: boolean
  onPlay: (seconds: number) => void
}

const NO_QUERY = parseQuery('')

const LineRow = memo(function LineRow({ line, selected, playing, isCurrentMatch, query, youtubeUrl, canPlay, onPlay }: LineRowProps) {
  const href = youtubeLinkAt(youtubeUrl, line.seconds)
  const label = formatTimestamp(line.seconds)
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!canPlay || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onPlay(line.seconds)
  }
  return (
    <div
      data-line-index={line.index}
      data-selected={selected || undefined}
      data-playing={playing || undefined}
      data-current-match={isCurrentMatch || undefined}
      className={cn(
        'grid scroll-my-16 grid-cols-[3.75rem_minmax(0,1fr)] gap-2 rounded-md border-l-2 border-transparent py-1 pr-2 pl-1.5 leading-relaxed',
        'data-selected:bg-accent data-selected:text-accent-foreground',
        'data-playing:border-primary data-playing:bg-primary/8',
        'data-current-match:ring-1 data-current-match:ring-primary/60',
      )}
    >
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          aria-label={canPlay ? m.transcript.playFromHere(label) : m.transcript.openOnYoutubeAt(label)}
          title={canPlay ? m.transcript.playHere : m.transcript.openOnYoutube}
          className="self-start rounded-sm pt-px font-sans text-xs text-muted-foreground tabular-nums hover:text-primary"
        >
          {label}
        </a>
      ) : (
        <span className="self-start pt-px font-sans text-xs text-muted-foreground tabular-nums">{label}</span>
      )}
      <p className="text-[0.95rem]">
        <Highlighted text={line.text} query={query} />
      </p>
    </div>
  )
})

function TranscriptSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={m.transcript.loading}>
      {Array.from({ length: 12 }, (_, index) => (
        <div key={index} className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-2">
          <Skeleton className="h-4 w-10" />
          <Skeleton className={cn('h-4', index % 3 === 0 ? 'w-4/5' : 'w-full')} />
        </div>
      ))}
    </div>
  )
}

function TranscriptBody({
  transcript,
  slug,
  youtubeUrl,
  selectedSeconds,
  initialQuery,
  playback,
  onSelectLine,
}: Omit<TranscriptPanelProps, 'onClose' | 'className'> & { transcript: ParsedTranscript }) {
  const [rawQuery, setRawQuery] = useState(initialQuery ?? '')
  const debouncedQuery = useDebouncedValue(rawQuery, 150)
  const query = useMemo(() => parseQuery(debouncedQuery), [debouncedQuery])
  const normalizedLines = useMemo(() => transcript.lines.map((line) => normalizeForMatching(line.text).trim()), [transcript])
  const hits = useMemo(() => findHitsInLines(transcript.lines, normalizedLines, query), [transcript, normalizedLines, query])
  const hitLines = useMemo(() => {
    const lines = new Set<number>()
    for (const hit of hits) for (let offset = 0; offset < 3; offset += 1) lines.add(hit.lineIndex + offset)
    return lines
  }, [hits])
  const [matchCursor, setMatchCursor] = useState(0)
  const [follow, setFollow] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)

  const [trackedHits, setTrackedHits] = useState(hits)
  if (trackedHits !== hits) {
    setTrackedHits(hits)
    let nearest = 0
    if (selectedSeconds !== null) {
      const index = hits.findIndex((hit) => hit.seconds >= selectedSeconds)
      nearest = index >= 0 ? index : 0
    }
    setMatchCursor(nearest)
  }

  const selectedIndex = selectedSeconds === null ? -1 : lineIndexAtOrBefore(transcript.lines, selectedSeconds)
  const playingIndex =
    playback.active && playback.currentTime !== null ? lineIndexAtOrBefore(transcript.lines, playback.currentTime) : -1
  const currentHit = hits[matchCursor]

  const scrollToLine = (index: number, behavior: ScrollBehavior) => {
    const element = listRef.current?.querySelector<HTMLElement>(`[data-line-index="${index}"]`)
    const viewport = element?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]')
    if (!element || !viewport) return
    const elementBox = element.getBoundingClientRect()
    const viewportBox = viewport.getBoundingClientRect()
    const top = elementBox.top - viewportBox.top + viewport.scrollTop - viewport.clientHeight / 2 + elementBox.height / 2
    viewport.scrollTo({ top: Math.max(0, top), behavior })
  }

  useEffect(() => {
    if (selectedIndex >= 0) scrollToLine(selectedIndex, 'auto')
  }, [selectedIndex, slug])

  useEffect(() => {
    if (currentHit) scrollToLine(currentHit.lineIndex, scrollBehavior())
  }, [currentHit])

  useEffect(() => {
    if (follow && playback.isPlaying && playingIndex >= 0) scrollToLine(playingIndex, scrollBehavior())
  }, [follow, playback.isPlaying, playingIndex])

  const stepMatch = (direction: 1 | -1) => {
    if (hits.length === 0) return
    setMatchCursor((cursor) => (cursor + direction + hits.length) % hits.length)
  }

  const handleSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      stepMatch(event.shiftKey ? -1 : 1)
    }
    if (event.key === 'Escape' && rawQuery) {
      event.stopPropagation()
      setRawQuery('')
    }
  }

  const stopFollowing = () => {
    if (playback.isPlaying) setFollow(false)
  }

  const playAt = (seconds: number) => {
    setFollow(true)
    onSelectLine?.(seconds)
    playback.playAt(seconds)
  }

  const hasQuery = !query.isEmpty
  const hitLineIndex = currentHit?.lineIndex ?? -1

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b px-4 pb-3">
        <InputGroup className="h-9">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={rawQuery}
            onChange={(event) => setRawQuery(event.target.value)}
            onKeyDown={handleSearchKey}
            placeholder={m.transcript.searchPlaceholder}
            aria-label={m.transcript.searchPlaceholder}
          />
        </InputGroup>
        <div className="flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span aria-live="polite" className="tabular-nums">
            {hasQuery
              ? hits.length > 0
                ? m.transcript.matchPosition(matchCursor + 1, hits.length, m.transcript.matchesLabel(hits.length))
                : m.transcript.noMatches
              : m.transcript.lineCount(transcript.lines.length)}
          </span>
          <div className="flex items-center gap-1">
            {playback.active ? (
              <Toggle
                size="sm"
                variant="outline"
                pressed={follow}
                onPressedChange={setFollow}
                aria-label={m.transcript.follow}
                className="h-7 px-2 text-xs"
              >
                <LocateFixedIcon data-icon="inline-start" />
                {m.transcript.follow}
              </Toggle>
            ) : null}
            {hasQuery ? (
              <>
                <Button variant="ghost" size="icon-sm" onClick={() => stepMatch(-1)} disabled={hits.length === 0} aria-label={m.transcript.previousMatch}>
                  <ChevronUpIcon />
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={() => stepMatch(1)} disabled={hits.length === 0} aria-label={m.transcript.nextMatch}>
                  <ChevronDownIcon />
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
      <ScrollArea
        className="min-h-0 flex-1"
        onWheel={stopFollowing}
        onTouchMove={stopFollowing}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('[data-slot="scroll-area-scrollbar"]')) stopFollowing()
        }}
        onKeyDown={(event) => {
          if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) stopFollowing()
        }}
      >
        <div ref={listRef} className="flex flex-col px-2 py-3 font-serif" role="list" aria-label={m.transcript.linesLabel}>
          {transcript.untimedText.length > 0 ? (
            <p className="px-2 pb-2 text-sm text-muted-foreground">{transcript.untimedText.join(' ')}</p>
          ) : null}
          {transcript.lines.map((line) => (
            <div role="listitem" key={line.index}>
              <LineRow
                line={line}
                selected={line.index === selectedIndex}
                playing={line.index === playingIndex}
                isCurrentMatch={line.index === hitLineIndex}
                query={hitLines.has(line.index) ? query : NO_QUERY}
                youtubeUrl={youtubeUrl}
                canPlay={playback.available}
                onPlay={playAt}
              />
            </div>
          ))}
          {transcript.lines.length === 0 ? (
            <p className="px-2 py-6 text-sm text-muted-foreground">{m.transcript.noTimedLines}</p>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  )
}

export function TranscriptPanel(props: TranscriptPanelProps) {
  const { slug, onClose, className } = props
  const state = useTranscript(slug, true)
  const transcript = state.status === 'ready' ? state.transcript : null
  const youtubeUrl = props.youtubeUrl ?? transcript?.url

  return (
    <section aria-label={m.transcript.title} className={cn('flex min-h-0 flex-col bg-card', className)}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-semibold">{m.transcript.title}</h2>
          {transcript ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[transcript.source, transcript.downloaded ? m.transcript.downloaded(formatDate(transcript.downloaded)) : null].filter(Boolean).join(', ')}
            </p>
          ) : null}
          {transcript?.note ? (
            <details className="mt-1 text-xs text-muted-foreground">
              <summary className="cursor-pointer select-none hover:text-foreground">{m.transcript.noteSummary}</summary>
              <p className="mt-1 leading-relaxed">{transcript.note}</p>
            </details>
          ) : null}
        </div>
        {onClose ? (
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={m.transcript.close}>
            <XIcon />
          </Button>
        ) : null}
      </header>
      {state.status === 'ready' ? (
        <TranscriptBody {...props} transcript={state.transcript} youtubeUrl={youtubeUrl} />
      ) : state.status === 'error' ? (
        <div className="p-4">
          <Alert variant="destructive">
            <AlertTitle>{m.transcript.loadFailed}</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-3">
              <span>{state.message}</span>
              <Button variant="outline" size="sm" onClick={() => void loadTranscript(slug, true)}>
                <RotateCwIcon data-icon="inline-start" />
                {m.transcript.retry}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      ) : state.status === 'missing' ? (
        <Empty className="p-6">
          <EmptyHeader>
            <EmptyTitle>{m.transcript.missingTitle}</EmptyTitle>
            <EmptyDescription>{m.transcript.missingDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <TranscriptSkeleton />
      )}
    </section>
  )
}
