import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Loader2Icon, SearchIcon, XIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { improvementProjectByKey } from '@/content/improvements'
import { library } from '@/content/library'
import { formatTimestamp } from '@/content/timestamps'
import type { TranscriptLine } from '@/content/transcripts'
import { m } from '@/i18n'
import { useDebouncedValue } from '@/lib/hooks'
import { improvementsPath, isSearchScope, topicPath, videoPath, type SearchScope } from '@/app/paths'
import { usePageTitle } from '@/app/usePageTitle'
import { Highlighted } from './Highlighted'
import { parseQuery, type ParsedQuery } from './query'
import { searchLibrary, type SearchHit } from './searchIndex'
import { snippetAround } from './snippet'
import {
  prepareTranscriptIndex,
  searchTranscripts,
  useTranscriptIndexStatus,
  type TranscriptVideoResult,
} from './transcriptSearch'

const SCOPE_LABELS: Record<SearchScope, string> = m.search.scopes

const INITIAL_HITS_PER_VIDEO = 4
const MORE_HITS_STEP = 10

function SearchHints() {
  return (
    <ul className="mt-3 flex flex-col gap-1.5 text-left text-sm text-muted-foreground">
      <li>{m.search.hints.diacritics}</li>
      <li>{m.search.hints.phrase}</li>
      <li>{m.search.hints.prefix}</li>
      <li>{m.search.hints.captions}</li>
    </ul>
  )
}

function ResultSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mt-12 first:mt-8" aria-label={title}>
      <header className="flex items-baseline justify-between gap-3 border-b pb-2">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{count}</span>
      </header>
      {children}
    </section>
  )
}

function VideoHits({ hits, query }: { hits: SearchHit[]; query: ParsedQuery }) {
  return (
    <ul className="divide-y">
      {hits.map((hit) => {
        const video = hit.document.videoSlug ? library.videoBySlug.get(hit.document.videoSlug) : undefined
        if (!video) return null
        return (
          <li key={hit.document.id} className="py-3">
            <Link to={videoPath(video.slug)} className="group flex flex-col gap-0.5">
              <span className="font-heading text-lg leading-snug font-semibold group-hover:text-primary">
                <Highlighted text={video.title} query={query} extraTerms={hit.terms} />
              </span>
              <span className="text-sm text-muted-foreground">{video.channel ?? m.search.withoutNote}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function TextHits({ hits, query, kind }: { hits: SearchHit[]; query: ParsedQuery; kind: 'note' | 'topic' }) {
  return (
    <ul className="divide-y">
      {hits.map((hit) => {
        const { document } = hit
        const video = document.videoSlug ? library.videoBySlug.get(document.videoSlug) : undefined
        const topic = document.topicSlug ? library.topicBySlug.get(document.topicSlug) : undefined
        const to =
          kind === 'topic'
            ? topicPath(document.topicSlug ?? '', document.insightId)
            : videoPath(document.videoSlug ?? '', {
                seconds: document.seconds ?? undefined,
                transcript: document.seconds !== null && document.seconds !== undefined,
              })
        const source = kind === 'topic' ? topic?.title : video?.title
        return (
          <li key={document.id} className="py-3">
            <Link to={to} className="group flex flex-col gap-1">
              <span className="font-serif leading-relaxed [overflow-wrap:anywhere] text-foreground">
                <Highlighted text={snippetAround(document.text, query, hit.terms, 130)} query={query} extraTerms={hit.terms} />
              </span>
              <span className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span className="font-medium text-primary">{source}</span>
                {document.context ? <span>{document.context}</span> : null}
                {document.seconds !== null && document.seconds !== undefined ? (
                  <span className="tabular-nums">{formatTimestamp(document.seconds)}</span>
                ) : null}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function ProposalHits({ hits, query }: { hits: SearchHit[]; query: ParsedQuery }) {
  return (
    <ul className="divide-y">
      {hits.map((hit) => {
        const { document } = hit
        const project = improvementProjectByKey.get(document.projectKey ?? '')
        return (
          <li key={document.id} className="py-3">
            <Link to={improvementsPath(document.projectKey, document.proposalId)} className="group flex flex-col gap-1">
              <span className="font-heading text-lg leading-snug font-semibold group-hover:text-primary">
                <Highlighted text={document.title} query={query} extraTerms={hit.terms} />
              </span>
              <span className="font-serif leading-relaxed text-foreground">
                <Highlighted text={snippetAround(document.text, query, hit.terms, 130)} query={query} extraTerms={hit.terms} />
              </span>
              <span className="text-xs font-medium text-primary">{project?.title ?? document.projectKey}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function ContextLine({ line, query, emphasis }: { line: TranscriptLine | undefined; query: ParsedQuery; emphasis: boolean }) {
  if (!line) return null
  return (
    <span className={emphasis ? 'text-foreground' : 'text-muted-foreground'}>
      <Highlighted text={line.text} query={query} />{' '}
    </span>
  )
}

function TranscriptGroup({ result, query, rawQuery }: { result: TranscriptVideoResult; query: ParsedQuery; rawQuery: string }) {
  const [visible, setVisible] = useState(INITIAL_HITS_PER_VIDEO)
  const video = library.videoBySlug.get(result.slug)
  const title = video?.title ?? result.slug
  return (
    <section className="py-5" aria-label={title}>
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="font-heading text-lg leading-snug font-semibold">
            <Link to={videoPath(result.slug)} className="hover:text-primary hover:underline">
              {title}
            </Link>
          </h3>
          <p className="text-xs text-muted-foreground">{video?.channel ?? m.search.withoutNote}</p>
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">{m.common.counts.matches(result.hits.length)}</span>
      </header>
      <ol className="flex flex-col gap-1">
        {result.hits.slice(0, visible).map((hit) => (
          <li key={hit.lineIndex}>
            <Link
              to={videoPath(result.slug, { seconds: hit.seconds, transcript: true, transcriptQuery: rawQuery })}
              className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
            >
              <span className="pt-0.5 text-xs font-medium text-primary tabular-nums">{formatTimestamp(hit.seconds)}</span>
              <span className="font-serif text-[0.97rem] leading-relaxed [overflow-wrap:anywhere]">
                <ContextLine line={result.lines[hit.lineIndex - 1]} query={query} emphasis={false} />
                <ContextLine line={result.lines[hit.lineIndex]} query={query} emphasis />
                <ContextLine line={result.lines[hit.lineIndex + 1]} query={query} emphasis={false} />
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {result.hits.length > visible ? (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setVisible((count) => count + MORE_HITS_STEP)}>
          {m.search.showMore(result.hits.length - visible)}
        </Button>
      ) : null}
    </section>
  )
}

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const urlQuery = params.get('q') ?? ''
  const scopeParam = params.get('scope')
  const scope: SearchScope = isSearchScope(scopeParam) ? scopeParam : 'all'
  const [input, setInput] = useState(urlQuery)
  const debouncedInput = useDebouncedValue(input, 220)
  const status = useTranscriptIndexStatus()

  usePageTitle(urlQuery ? m.search.pageTitle(urlQuery) : m.search.title)

  const [trackedUrlQuery, setTrackedUrlQuery] = useState(urlQuery)
  if (trackedUrlQuery !== urlQuery) {
    setTrackedUrlQuery(urlQuery)
    if (urlQuery !== debouncedInput) setInput(urlQuery)
  }

  useEffect(() => {
    if (debouncedInput === urlQuery) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (debouncedInput) next.set('q', debouncedInput)
        else next.delete('q')
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }, [debouncedInput, urlQuery, setParams])

  const deferredQuery = useDeferredValue(urlQuery)
  const query = useMemo(() => parseQuery(deferredQuery), [deferredQuery])

  useEffect(() => {
    if (!query.isEmpty) void prepareTranscriptIndex()
  }, [query])

  const libraryHits = useMemo(() => searchLibrary(query), [query])
  const transcriptResults = useMemo(() => {
    void status.version
    return searchTranscripts(query)
  }, [query, status.version])

  const noteCount = libraryHits.videos.length + libraryHits.noteInsights.length
  const topicCount = libraryHits.topics.length + libraryHits.topicInsights.length
  const proposalCount = libraryHits.proposals.length
  const transcriptCount = transcriptResults.reduce((sum, result) => sum + result.hits.length, 0)
  const counts: Record<SearchScope, number> = {
    all: noteCount + topicCount + proposalCount + transcriptCount,
    notes: noteCount,
    topics: topicCount,
    improvements: proposalCount,
    transcripts: transcriptCount,
  }
  const show = (target: SearchScope) => scope === 'all' || scope === target
  const transcriptsLoading = status.status === 'loading'
  const visibleCount = counts[scope]

  const setScope = (value: string) => {
    if (!isSearchScope(value)) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === 'all') next.delete('scope')
        else next.set('scope', value)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  return (
    <div className="mx-auto w-full max-w-[52rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.search.title}</h1>
        <p className="font-serif text-lg text-muted-foreground">{m.search.intro}</p>
      </header>

      <div className="mt-8 flex flex-col gap-4">
        <InputGroup className="h-11">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="text"
            enterKeyHint="search"
            autoFocus
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={m.search.placeholder}
            aria-label={m.search.inputLabel}
            className="text-base"
          />
          {input ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" onClick={() => setInput('')} aria-label={m.search.clear}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={1}
          value={scope}
          onValueChange={setScope}
          aria-label={m.search.scopeLabel}
          className="flex-wrap justify-start"
        >
          {(Object.keys(SCOPE_LABELS) as SearchScope[]).map((value) => (
            <ToggleGroupItem key={value} value={value} className="rounded-full px-3">
              {SCOPE_LABELS[value]}
              {!query.isEmpty ? <span className="text-muted-foreground tabular-nums">{counts[value]}</span> : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          {transcriptsLoading ? (
            <>
              <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
              {m.search.loadingTranscripts(status.loaded, status.total)}
            </>
          ) : !query.isEmpty ? (
            <span>
              {m.search.resultCount(visibleCount)}
              {status.failed > 0 ? m.search.failedTranscripts(status.failed) : ''}
            </span>
          ) : null}
        </div>
      </div>
      <Separator className="mt-2" />

      {query.isEmpty ? (
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">{m.search.emptyTitle}</EmptyTitle>
            <EmptyDescription>{m.search.emptyDescription}</EmptyDescription>
          </EmptyHeader>
          <SearchHints />
        </Empty>
      ) : visibleCount === 0 && !transcriptsLoading ? (
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">{m.search.noResultsTitle(deferredQuery)}</EmptyTitle>
            <EmptyDescription>
              {scope !== 'all' && counts.all > 0 ? m.search.otherScopeHasResults : m.search.tryShorter}
            </EmptyDescription>
          </EmptyHeader>
          <SearchHints />
        </Empty>
      ) : (
        <div>
          {show('notes') && libraryHits.videos.length > 0 ? (
            <ResultSection title={m.search.sections.videos} count={libraryHits.videos.length}>
              <VideoHits hits={libraryHits.videos} query={query} />
            </ResultSection>
          ) : null}
          {show('notes') && libraryHits.noteInsights.length > 0 ? (
            <ResultSection title={m.search.sections.notes} count={libraryHits.noteInsights.length}>
              <TextHits hits={libraryHits.noteInsights.slice(0, 40)} query={query} kind="note" />
            </ResultSection>
          ) : null}
          {show('topics') && libraryHits.topics.length + libraryHits.topicInsights.length > 0 ? (
            <ResultSection title={m.search.sections.topics} count={libraryHits.topics.length + libraryHits.topicInsights.length}>
              {libraryHits.topics.length > 0 ? (
                <ul className="flex flex-wrap gap-2 py-3">
                  {libraryHits.topics.map((hit) => (
                    <li key={hit.document.id}>
                      <Link to={topicPath(hit.document.topicSlug ?? '')} className="font-heading text-lg font-semibold hover:text-primary hover:underline">
                        <Highlighted text={hit.document.title} query={query} extraTerms={hit.terms} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <TextHits hits={libraryHits.topicInsights.slice(0, 40)} query={query} kind="topic" />
            </ResultSection>
          ) : null}
          {show('improvements') && proposalCount > 0 ? (
            <ResultSection title={m.search.sections.improvements} count={proposalCount}>
              <ProposalHits hits={libraryHits.proposals.slice(0, 40)} query={query} />
            </ResultSection>
          ) : null}
          {show('transcripts') && (transcriptResults.length > 0 || transcriptsLoading) ? (
            <ResultSection title={m.search.sections.transcripts} count={transcriptCount}>
              <div className="divide-y">
                {transcriptResults.map((result) => (
                  <TranscriptGroup key={`${result.slug}:${deferredQuery}`} result={result} query={query} rawQuery={deferredQuery} />
                ))}
              </div>
            </ResultSection>
          ) : null}
        </div>
      )}
    </div>
  )
}
