import { useCallback, useMemo, useState } from 'react'
import { ChevronLeftIcon, ExternalLinkIcon, FileQuestionIcon, ScaleIcon, ScrollTextIcon } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Markdown } from '@/components/markdown/Markdown'
import { VideoMomentContext, type VideoMoment } from '@/components/markdown/videoMoment'
import { proposalsCitingVideo } from '@/content/improvements'
import { library, topicTitle, type Video } from '@/content/library'
import type { NoteSection } from '@/content/notes'
import { formatDuration, youtubeLinkAt } from '@/content/timestamps'
import { useTranscript } from '@/content/transcriptStore'
import { useMediaQuery } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { MarketingBanner } from '@/jobs/MarketingBanner'
import { RemoveVideoAction } from '@/jobs/RemoveVideoAction'
import { ExtractVideoProposalsDialog } from '@/jobs/ExtractProposalsDialog'
import { canExtractProposals } from '@/content/proposalProjects'
import { useYoutubePlayer } from '@/player/useYoutubePlayer'
import { VideoPlayer } from '@/player/VideoPlayer'
import { parseYoutubeId } from '@/player/youtube'
import { TranscriptPanel, type TranscriptPlayback } from '@/transcript/TranscriptPanel'
import { usePageTitle } from '@/app/usePageTitle'
import { formatDate, m } from '@/i18n'
import { TableOfContents } from './TableOfContents'
import { VideoPager } from './VideoPager'
import { VideoProposals } from './VideoProposals'

function NoteSectionBlock({ section, video }: { section: NoteSection; video: Video }) {
  const headingIds = video.note?.headingIds
  if (section.kind === 'intro') {
    return <Markdown markdown={section.markdown} basePath={video.notePath} headingIds={headingIds} />
  }
  const headingId = section.id
  if (section.kind === 'evaluation') {
    return (
      <section
        aria-labelledby={headingId}
        className="mt-14 rounded-xl border border-primary/25 bg-marginalia px-5 py-6 text-marginalia-foreground sm:px-7"
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={headingId} tabIndex={-1} className="scroll-mt-6 font-heading text-2xl font-semibold tracking-tight">
            {section.title}
          </h2>
          <p className="flex items-center gap-1.5 font-sans text-xs text-muted-foreground">
            <ScaleIcon className="size-3.5" aria-hidden="true" />
            {m.video.evaluationNote}
          </p>
        </div>
        <Markdown markdown={section.markdown} basePath={video.notePath} headingIds={headingIds} className="reading-compact" />
      </section>
    )
  }
  return (
    <section aria-labelledby={headingId} className="mt-14 first:mt-0">
      <h2 id={headingId} tabIndex={-1} className="mb-4 scroll-mt-6 font-heading text-2xl font-semibold tracking-tight">
        {section.title}
      </h2>
      <Markdown
        markdown={section.markdown}
        basePath={video.notePath}
        headingIds={headingIds}
        className={cn(section.kind === 'essence' && 'reading-lead')}
      />
    </section>
  )
}

function readSeconds(value: string | null): number | null {
  if (value === null || value.trim() === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null
}

const PROPOSALS_TAB = 'proposals'
const NOTE_TAB = 'note'

function VideoView({ video }: { video: Video }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const isWide = useMediaQuery('(min-width: 1280px)')
  const [docked, setDocked] = useState(false)
  const hasNote = video.note !== null
  const citingProposals = proposalsCitingVideo(video.slug)
  const transcriptState = useTranscript(video.slug, !hasNote)
  const youtubeUrl = video.url ?? (transcriptState.status === 'ready' ? transcriptState.transcript.url : undefined)
  const videoId = parseYoutubeId(youtubeUrl)
  const selectedSeconds = readSeconds(searchParams.get('t'))
  const transcriptOpen = searchParams.get('view') === 'transcript'
  const transcriptQuery = searchParams.get('find') ?? undefined
  const hasProposals = citingProposals.length > 0
  const activeTab = hasProposals && searchParams.get('tab') === PROPOSALS_TAB ? PROPOSALS_TAB : NOTE_TAB
  const player = useYoutubePlayer(videoId, selectedSeconds ?? 0)

  usePageTitle(video.title)

  const updateParams = useCallback(
    (changes: Record<string, string | null>, replace: boolean) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace, preventScrollReset: true },
      )
    },
    [setSearchParams],
  )

  const playPlayerAt = player.playAt
  const playAt = useCallback(
    (seconds: number) => {
      playPlayerAt(seconds)
      updateParams({ t: String(seconds) }, true)
    },
    [playPlayerAt, updateParams],
  )

  const showInTranscript = useCallback(
    (seconds: number) => updateParams({ view: 'transcript', t: String(seconds) }, false),
    [updateParams],
  )

  const closeTranscript = useCallback(() => updateParams({ view: null, find: null }, false), [updateParams])
  const openTranscript = useCallback(() => updateParams({ view: 'transcript' }, false), [updateParams])
  const selectTab = useCallback((tab: string) => updateParams({ tab: tab === PROPOSALS_TAB ? PROPOSALS_TAB : null }, false), [updateParams])

  const moment = useMemo<VideoMoment>(
    () => ({ videoUrl: youtubeUrl, selectedSeconds, canPlay: videoId !== null, playAt, showInTranscript }),
    [youtubeUrl, selectedSeconds, videoId, playAt, showInTranscript],
  )

  const playback: TranscriptPlayback = {
    available: videoId !== null,
    active: player.activated,
    isPlaying: player.isPlaying,
    currentTime: player.currentTime,
    playAt,
  }

  const duration = formatDuration(video.duration)
  const headings = video.note?.headings ?? []
  const showRailTranscript = hasNote && transcriptOpen && isWide
  const showSheetTranscript = hasNote && transcriptOpen && !isWide

  const transcriptPanelProps = {
    slug: video.slug,
    youtubeUrl,
    selectedSeconds,
    initialQuery: transcriptQuery,
    playback,
    onSelectLine: (seconds: number) => updateParams({ t: String(seconds) }, true),
  }

  const noteContent = video.note ? (
    video.note.sections.map((section) => <NoteSectionBlock key={section.id} section={section} video={video} />)
  ) : (
    <div className="flex flex-col gap-6">
      <Alert>
        <FileQuestionIcon />
        <AlertTitle>{m.video.noNoteTitle}</AlertTitle>
        <AlertDescription>{m.video.noNoteDescription}</AlertDescription>
      </Alert>
      {video.hasTranscript ? (
        <TranscriptPanel {...transcriptPanelProps} className="h-[78svh] overflow-hidden rounded-xl border" />
      ) : null}
    </div>
  )

  return (
    <VideoMomentContext.Provider value={moment}>
      <div
        className={cn(
          'mx-auto w-full max-w-[92rem] px-4 sm:px-8',
          hasNote && 'xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-10',
        )}
      >
        <article className="mx-auto w-full max-w-[44rem] min-w-0 pt-6 pb-16 sm:pt-10">
          {video.marketing === 'da' || video.marketing === 'delimicno' ? <MarketingBanner video={video} /> : null}
          <nav aria-label={m.video.breadcrumb} className="mb-8">
            <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground">
              <Link to="/">
                <ChevronLeftIcon data-icon="inline-start" />
                {m.video.allVideos}
              </Link>
            </Button>
          </nav>

          <header className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              {video.channel ? (
                <Link
                  to={`/?kanal=${encodeURIComponent(video.channelSlug ?? '')}`}
                  className="w-fit text-sm font-medium text-primary hover:underline"
                >
                  {video.channel}
                </Link>
              ) : null}
              <h1 className="font-heading text-[2rem] leading-[1.12] font-semibold tracking-[-0.015em] text-balance sm:text-[2.6rem]">
                {video.title}
              </h1>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
              <div className="flex gap-1.5">
                <dt>{m.video.published}</dt>
                <dd className="text-foreground">{formatDate(video.published)}</dd>
              </div>
              {video.processed ? (
                <div className="flex gap-1.5">
                  <dt>{m.video.processed}</dt>
                  <dd className="text-foreground">{formatDate(video.processed)}</dd>
                </div>
              ) : null}
              {duration ? (
                <div className="flex gap-1.5">
                  <dt>{m.video.duration}</dt>
                  <dd className="text-foreground tabular-nums">{duration}</dd>
                </div>
              ) : null}
            </dl>
            {video.topics.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5" aria-label={m.video.topicsLabel}>
                {video.topics.map((topic) => (
                  <li key={topic}>
                    <Badge asChild variant="secondary" className="h-6 px-2.5">
                      <Link to={`/topics/${topic}`}>{topicTitle(topic)}</Link>
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {youtubeUrl ? (
                <Button asChild variant="outline">
                  <a href={youtubeLinkAt(youtubeUrl, selectedSeconds ?? undefined) ?? youtubeUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLinkIcon data-icon="inline-start" />
                    {m.video.openOnYoutube}
                  </a>
                </Button>
              ) : null}
              {hasNote && video.hasTranscript ? (
                <Button
                  variant={transcriptOpen ? 'secondary' : 'outline'}
                  aria-pressed={transcriptOpen}
                  onClick={transcriptOpen ? closeTranscript : openTranscript}
                >
                  <ScrollTextIcon data-icon="inline-start" />
                  {transcriptOpen ? m.video.hideTranscript : m.video.transcript}
                </Button>
              ) : null}
              {canExtractProposals(video) ? <ExtractVideoProposalsDialog video={video} /> : null}
              {video.marketing === 'da' ? null : <RemoveVideoAction folder={video.slug} variant="outline" size="default" />}
            </div>
          </header>

          {videoId && youtubeUrl ? (
            <div className="mt-8">
              <VideoPlayer
                videoId={videoId}
                title={video.title}
                youtubeUrl={youtubeUrl}
                cuedSeconds={selectedSeconds ?? 0}
                controller={player}
                onDockedChange={setDocked}
              />
            </div>
          ) : null}

          {hasProposals ? (
            <Tabs value={activeTab} onValueChange={selectTab} className="mt-12 gap-8">
              <TabsList variant="line" aria-label={m.video.pageParts}>
                <TabsTrigger value={NOTE_TAB}>{hasNote ? m.video.noteTab : m.video.transcript}</TabsTrigger>
                <TabsTrigger value={PROPOSALS_TAB}>
                  {m.video.proposalsTab}
                  <span className="text-muted-foreground tabular-nums">{citingProposals.length}</span>
                </TabsTrigger>
              </TabsList>
              <TabsContent value={NOTE_TAB} className="text-base">
                {noteContent}
              </TabsContent>
              <TabsContent value={PROPOSALS_TAB} className="text-base">
                <VideoProposals proposals={citingProposals} />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="mt-12">{noteContent}</div>
          )}

          <VideoPager video={video} />
        </article>

        {hasNote ? (
          <aside className="hidden xl:block" aria-label={showRailTranscript ? m.video.transcript : m.video.contents}>
            <div className={cn('sticky top-0 flex h-svh flex-col py-8', docked && 'pb-60')}>
              {showRailTranscript ? (
                <TranscriptPanel
                  key={`${video.slug}:${transcriptQuery ?? ''}`}
                  {...transcriptPanelProps}
                  onClose={closeTranscript}
                  className="min-h-0 flex-1 overflow-hidden rounded-xl border shadow-sm"
                />
              ) : activeTab === NOTE_TAB ? (
                <div className="min-h-0 overflow-y-auto pt-24 pr-2">
                  <TableOfContents headings={headings} />
                </div>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>

      <Sheet open={showSheetTranscript} onOpenChange={(open) => (open ? openTranscript() : closeTranscript())}>
        <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md" showCloseButton={false}>
          <SheetTitle className="sr-only">{m.video.transcript}</SheetTitle>
          <SheetDescription className="sr-only">{m.video.transcriptSheetDescription(video.title)}</SheetDescription>
          <TranscriptPanel
            key={`${video.slug}:${transcriptQuery ?? ''}`}
            {...transcriptPanelProps}
            onClose={closeTranscript}
            className="h-full"
          />
        </SheetContent>
      </Sheet>
    </VideoMomentContext.Provider>
  )
}

export function VideoPage() {
  const { slug = '' } = useParams()
  const video = library.videoBySlug.get(slug)
  if (!video) return <NotFoundPage message={m.video.notFound} />
  return <VideoView key={video.slug} video={video} />
}
