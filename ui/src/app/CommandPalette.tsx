import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { FileTextIcon, LibraryIcon, LightbulbIcon, ListIcon, Loader2Icon, PlayCircleIcon, ScrollTextIcon, TagIcon, TagsIcon, TextSearchIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { improvementProjectByKey } from '@/content/improvements'
import { library } from '@/content/library'
import { m } from '@/i18n'
import { formatTimestamp } from '@/content/timestamps'
import { useDebouncedValue } from '@/lib/hooks'
import { Highlighted } from '@/search/Highlighted'
import { parseQuery } from '@/search/query'
import { searchLibrary } from '@/search/searchIndex'
import { snippetAround } from '@/search/snippet'
import { prepareTranscriptIndex, searchTranscripts, useTranscriptIndexStatus } from '@/search/transcriptSearch'
import { improvementsPath, searchPath, topicPath, videoPath } from './paths'
import { usePalette } from './paletteContext'

type PaletteScope = 'all' | 'transcripts'

const LIMITS = { videos: 5, topics: 4, proposals: 4, insights: 8, transcript: 8 }

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function useGlobalPaletteShortcut() {
  const { open, setOpen } = usePalette()
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(!open)
        return
      }
      if (event.key === '/' && !open && !event.ctrlKey && !event.metaKey && !event.altKey && !isEditableTarget(event.target)) {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, setOpen])
}

function PaletteResults({ rawQuery, scope, close }: { rawQuery: string; scope: PaletteScope; close: (path: string) => void }) {
  const status = useTranscriptIndexStatus()
  const deferred = useDeferredValue(rawQuery)
  const query = useMemo(() => parseQuery(deferred), [deferred])
  const hits = useMemo(() => searchLibrary(query, 12), [query])
  const transcriptHits = useMemo(() => {
    void status.version
    return searchTranscripts(query)
      .flatMap((result) => result.hits.slice(0, 3).map((hit) => ({ ...hit, slug: result.slug, lines: result.lines })))
      .slice(0, LIMITS.transcript)
  }, [query, status.version])

  if (query.isEmpty) {
    return (
      <CommandGroup heading={m.app.palette.goTo}>
        <CommandItem value="nav-videos" onSelect={() => close('/')}>
          <LibraryIcon />
          {m.app.palette.allVideos}
        </CommandItem>
        <CommandItem value="nav-topics" onSelect={() => close('/topics')}>
          <TagsIcon />
          {m.app.palette.allTopics}
        </CommandItem>
        <CommandItem value="nav-improvements" onSelect={() => close('/improvements')}>
          <LightbulbIcon />
          {m.app.palette.improvements}
        </CommandItem>
        <CommandItem value="nav-search" onSelect={() => close('/search')}>
          <TextSearchIcon />
          {m.app.palette.fullSearch}
        </CommandItem>
      </CommandGroup>
    )
  }

  const insights = [...hits.topicInsights, ...hits.noteInsights].sort((first, second) => second.score - first.score).slice(0, LIMITS.insights)
  const showLibrary = scope === 'all'
  const libraryCount = hits.videos.length + hits.topics.length + insights.length + hits.proposals.length
  const nothingFound = (showLibrary ? libraryCount : 0) + transcriptHits.length === 0 && status.status !== 'loading'

  return (
    <>
      <CommandEmpty>
        {status.status === 'loading' ? m.app.palette.searchingTranscripts : m.app.palette.noResultsFor(deferred)}
      </CommandEmpty>
      {nothingFound ? (
        <p className="px-3 py-5 text-center text-sm text-muted-foreground" role="status">
          {m.app.palette.noResultsFor(deferred)} {m.app.palette.noResultsHint}
        </p>
      ) : null}
      {showLibrary && hits.videos.length > 0 ? (
        <CommandGroup heading={m.app.palette.videos}>
          {hits.videos.slice(0, LIMITS.videos).map((hit) => {
            const video = hit.document.videoSlug ? library.videoBySlug.get(hit.document.videoSlug) : undefined
            if (!video) return null
            return (
              <CommandItem key={hit.document.id} value={hit.document.id} onSelect={() => close(videoPath(video.slug))}>
                <PlayCircleIcon />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">
                    <Highlighted text={video.title} query={query} extraTerms={hit.terms} />
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{video.channel ?? m.app.palette.withoutNote}</span>
                </span>
              </CommandItem>
            )
          })}
        </CommandGroup>
      ) : null}
      {showLibrary && hits.topics.length > 0 ? (
        <CommandGroup heading={m.app.palette.topics}>
          {hits.topics.slice(0, LIMITS.topics).map((hit) => (
            <CommandItem key={hit.document.id} value={hit.document.id} onSelect={() => close(topicPath(hit.document.topicSlug ?? ''))}>
              <TagIcon />
              <Highlighted text={hit.document.title} query={query} extraTerms={hit.terms} />
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}
      {showLibrary && hits.proposals.length > 0 ? (
        <CommandGroup heading={m.app.palette.improvements}>
          {hits.proposals.slice(0, LIMITS.proposals).map((hit) => (
            <CommandItem
              key={hit.document.id}
              value={hit.document.id}
              onSelect={() => close(improvementsPath(hit.document.projectKey, hit.document.proposalId))}
            >
              <LightbulbIcon />
              <span className="flex min-w-0 flex-col">
                <span className="truncate">
                  <Highlighted text={hit.document.title} query={query} extraTerms={hit.terms} />
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {improvementProjectByKey.get(hit.document.projectKey ?? '')?.title ?? hit.document.projectKey}
                </span>
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}
      {showLibrary && insights.length > 0 ? (
        <CommandGroup heading={m.app.palette.insights}>
          {insights.map((hit) => {
            const { document } = hit
            const isTopic = document.kind === 'insight'
            const hasMoment = document.seconds !== null && document.seconds !== undefined
            const path = isTopic
              ? topicPath(document.topicSlug ?? '', document.insightId)
              : videoPath(document.videoSlug ?? '', { seconds: document.seconds, transcript: hasMoment })
            const source = isTopic
              ? library.topicBySlug.get(document.topicSlug ?? '')?.title
              : library.videoBySlug.get(document.videoSlug ?? '')?.title
            return (
              <CommandItem key={document.id} value={document.id} onSelect={() => close(path)}>
                {isTopic ? <ListIcon /> : <FileTextIcon />}
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="line-clamp-2 text-[0.8125rem] leading-snug">
                    <Highlighted text={snippetAround(document.text, query, hit.terms, 70)} query={query} extraTerms={hit.terms} />
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {isTopic ? m.app.palette.topicSource(source ?? '') : (source ?? '')}
                    {hasMoment ? `, ${formatTimestamp(document.seconds ?? 0)}` : ''}
                  </span>
                </span>
              </CommandItem>
            )
          })}
        </CommandGroup>
      ) : null}
      {transcriptHits.length > 0 || status.status === 'loading' ? (
        <CommandGroup heading={m.app.palette.transcript}>
          {transcriptHits.map((hit) => {
            const line = hit.lines[hit.lineIndex]
            const next = hit.lines[hit.lineIndex + 1]
            const text = [line?.text, next?.text].filter(Boolean).join(' ')
            const video = library.videoBySlug.get(hit.slug)
            return (
              <CommandItem
                key={`${hit.slug}:${hit.lineIndex}`}
                value={`transcript:${hit.slug}:${hit.lineIndex}`}
                onSelect={() => close(videoPath(hit.slug, { seconds: hit.seconds, transcript: true, transcriptQuery: deferred }))}
              >
                <ScrollTextIcon />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="line-clamp-2 font-serif text-[0.8125rem] leading-snug">
                    <Highlighted text={text} query={query} />
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {video?.title ?? hit.slug}, {formatTimestamp(hit.seconds)}
                  </span>
                </span>
              </CommandItem>
            )
          })}
          {status.status === 'loading' ? (
            <CommandItem disabled value="transcripts-loading">
              <Loader2Icon className="animate-spin" />
              {m.app.palette.loadingTranscripts(status.loaded, status.total)}
            </CommandItem>
          ) : null}
        </CommandGroup>
      ) : null}
      <CommandSeparator />
      <CommandGroup>
        <CommandItem value="show-all-results" onSelect={() => close(searchPath(deferred, scope === 'transcripts' ? 'transcripts' : 'all'))}>
          <TextSearchIcon />
          {m.app.palette.showAllResults(deferred)}
        </CommandItem>
      </CommandGroup>
    </>
  )
}

export function CommandPalette() {
  const { open, setOpen } = usePalette()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [scope, setScope] = useState<PaletteScope>('all')
  const query = useDebouncedValue(input, 120)

  useGlobalPaletteShortcut()

  useEffect(() => {
    if (open) void prepareTranscriptIndex()
  }, [open])

  const location = useLocation()
  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.search, setOpen])

  const close = (path: string) => {
    setOpen(false)
    navigate(path)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title={m.app.palette.title}
      description={m.app.palette.description}
      className="sm:max-w-2xl"
    >
      <Command shouldFilter={false} loop>
        <CommandInput value={input} onValueChange={setInput} placeholder={m.app.palette.placeholder} />
        <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={scope}
            onValueChange={(value) => {
              if (value === 'all' || value === 'transcripts') setScope(value)
            }}
            aria-label={m.app.palette.scopeLabel}
          >
            <ToggleGroupItem value="all" className="h-7 px-2.5 text-xs">
              {m.app.palette.scopeAll}
            </ToggleGroupItem>
            <ToggleGroupItem value="transcripts" className="h-7 px-2.5 text-xs">
              {m.app.palette.scopeTranscripts}
            </ToggleGroupItem>
          </ToggleGroup>
          <span className="hidden text-xs text-muted-foreground sm:inline">{m.app.palette.keyboardHint}</span>
        </div>
        <CommandList className="max-h-[min(60svh,32rem)]">
          <PaletteResults rawQuery={query} scope={scope} close={close} />
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
