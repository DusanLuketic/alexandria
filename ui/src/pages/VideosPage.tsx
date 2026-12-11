import { useMemo } from 'react'
import { SearchIcon, XIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { buildChannels, library, topicTitle, type Video } from '@/content/library'
import { DEFAULT_VIDEO_AREA, VIDEO_AREAS, readArea, type VideoArea } from '@/content/notes'
import { foldForSearch } from '@/content/text'
import { formatDuration } from '@/content/timestamps'
import { usePageTitle } from '@/app/usePageTitle'
import { compareText, formatDayMonth, m } from '@/i18n'
import { AddVideoDialog } from '@/jobs/AddVideoDialog'
import { VideoThumbnail } from '@/player/VideoThumbnail'

type SortKey = 'published' | 'processed'

const AREA_INFO: Record<VideoArea, { title: string; description: string }> = m.videos.areas

function compareBy(key: SortKey) {
  return (first: Video, second: Video) => {
    const firstValue = key === 'processed' ? first.processed : first.published
    const secondValue = key === 'processed' ? second.processed : second.published
    const primary = compareText(secondValue ?? '', firstValue ?? '')
    if (primary !== 0) return primary
    return compareText(second.published ?? '', first.published ?? '')
  }
}

function matchesText(video: Video, text: string): boolean {
  if (!text) return true
  const haystack = foldForSearch([video.title, video.channel ?? '', video.essence, video.topics.map(topicTitle).join(' ')].join(' '))
  return foldForSearch(text)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

function VideoEntry({
  video,
  sortKey,
  activeTopics,
  onToggleTopic,
}: {
  video: Video
  sortKey: SortKey
  activeTopics: string[]
  onToggleTopic: (topic: string) => void
}) {
  const date = formatDayMonth(sortKey === 'processed' ? (video.processed ?? video.published) : video.published)
  const duration = formatDuration(video.duration)
  return (
    <li className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-4 gap-y-4 py-7 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-x-6 md:grid-cols-[4.5rem_minmax(0,1fr)_13rem]">
      <div className="row-span-2 flex flex-col items-start md:row-span-1" aria-hidden="true">
        <span className="font-heading text-[2.4rem] leading-none font-semibold tabular-nums sm:text-5xl">{date.day}</span>
        <span className="mt-1.5 text-xs text-muted-foreground">{date.monthYear}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {video.channel ? <span className="font-medium text-primary">{video.channel}</span> : null}
          {duration ? <span className="tabular-nums">{duration}</span> : null}
          <span className="sr-only">{m.videos.published(`${date.day}. ${date.monthYear}`)}</span>
          {video.marketing === 'da' ? (
            <Badge variant="destructive" title={video.marketingReason || undefined}>
              {m.videos.marketingYes}
              {video.marketingReason ? <span className="sr-only">: {video.marketingReason}</span> : null}
            </Badge>
          ) : null}
          {video.marketing === 'delimicno' ? (
            <Badge className="bg-warning/15 text-warning-foreground" title={video.marketingReason || undefined}>
              {m.videos.marketingPartial}
              {video.marketingReason ? <span className="sr-only">: {video.marketingReason}</span> : null}
            </Badge>
          ) : null}
          {!video.note ? (
            <Badge variant="outline" className="text-muted-foreground">
              {m.videos.noNoteBadge}
            </Badge>
          ) : null}
        </div>
        <h2 className="font-heading text-[1.4rem] leading-snug font-semibold tracking-[-0.01em] text-balance sm:text-[1.6rem]">
          <Link to={`/video/${video.slug}`} className="decoration-primary/50 decoration-1 underline-offset-4 hover:underline">
            {video.title}
          </Link>
        </h2>
        {video.essence ? (
          <p className="max-w-[62ch] font-serif text-[1.02rem] leading-relaxed text-muted-foreground">{video.essence}</p>
        ) : (
          <p className="text-sm text-muted-foreground italic">{m.videos.noNoteText}</p>
        )}
        {video.topics.length > 0 ? (
          <ul className="mt-1 flex flex-wrap gap-1.5" aria-label={m.videos.topicsLabel}>
            {video.topics.map((topic) => {
              const active = activeTopics.includes(topic)
              return (
                <li key={topic}>
                  <Badge asChild variant={active ? 'default' : 'secondary'}>
                    <button
                      type="button"
                      onClick={() => onToggleTopic(topic)}
                      aria-pressed={active}
                      title={active ? m.videos.removeTopicFilter : m.videos.filterByTopic}
                    >
                      {topicTitle(topic)}
                    </button>
                  </Badge>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
      <Link to={`/video/${video.slug}`} tabIndex={-1} aria-hidden="true" className="col-start-2 block w-full max-w-72 md:col-start-3 md:row-start-1">
        <VideoThumbnail url={video.url} />
      </Link>
    </li>
  )
}

export function VideosPage() {
  usePageTitle(null)
  const [params, setParams] = useSearchParams()
  const channels = params.getAll('kanal')
  const topics = params.getAll('tema')
  const sortKey: SortKey = params.get('sort') === 'processed' ? 'processed' : 'published'
  const text = params.get('q') ?? ''
  const area = readArea(params.get('oblast'))
  const currentArea = AREA_INFO[area]

  const update = (mutate: (next: URLSearchParams) => void) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        mutate(next)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  const setList = (key: string, values: string[]) =>
    update((next) => {
      next.delete(key)
      for (const value of values) next.append(key, value)
    })

  const toggleTopic = (topic: string) =>
    setList('tema', topics.includes(topic) ? topics.filter((item) => item !== topic) : [...topics, topic])

  const areaVideos = useMemo(() => library.videos.filter((video) => video.area === area), [area])
  const areaChannels = useMemo(() => buildChannels(areaVideos), [areaVideos])

  const setArea = (value: string) =>
    update((next) => {
      next.delete('kanal')
      next.delete('tema')
      if (readArea(value) === DEFAULT_VIDEO_AREA) next.delete('oblast')
      else next.set('oblast', value)
    })

  const filtered = useMemo(
    () =>
      areaVideos
        .filter((video) => channels.length === 0 || (video.channelSlug !== null && channels.includes(video.channelSlug)))
        .filter((video) => topics.every((topic) => video.topics.includes(topic)))
        .filter((video) => matchesText(video, text))
        .sort(compareBy(sortKey)),
    [areaVideos, channels, topics, text, sortKey],
  )

  const usedTopics = useMemo(
    () => library.topics.filter((topic) => areaVideos.some((video) => video.topics.includes(topic.slug))),
    [areaVideos],
  )
  const hasFilters = channels.length > 0 || topics.length > 0 || text.length > 0
  const clearFilters = () =>
    update((next) => {
      next.delete('kanal')
      next.delete('tema')
      next.delete('q')
    })

  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.videos.title}</h1>
          <AddVideoDialog />
        </div>
        <p className="max-w-[56ch] font-serif text-lg leading-relaxed text-muted-foreground">{currentArea.description}</p>
        <Tabs value={area} onValueChange={setArea} className="mt-4">
          <TabsList aria-label={m.videos.areaLabel}>
            {VIDEO_AREAS.map((key) => (
              <TabsTrigger key={key} value={key}>
                {AREA_INFO[key].title}
                <span className="text-muted-foreground tabular-nums">
                  {library.videos.filter((video) => video.area === key).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>

      <section aria-label={m.videos.filtersLabel} className="mt-10 flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <InputGroup className="h-10 sm:max-w-sm">
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              enterKeyHint="search"
              value={text}
              onChange={(event) => update((next) => (event.target.value ? next.set('q', event.target.value) : next.delete('q')))}
              placeholder={m.videos.filterPlaceholder}
              aria-label={m.videos.filterAria}
            />
            {text ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" onClick={() => update((next) => next.delete('q'))} aria-label={m.videos.clearText}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground" id="sort-label">
              {m.videos.sortBy}
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={sortKey}
              aria-labelledby="sort-label"
              onValueChange={(value) => {
                if (value) update((next) => (value === 'processed' ? next.set('sort', value) : next.delete('sort')))
              }}
            >
              <ToggleGroupItem value="objavljeno">{m.videos.sortPublished}</ToggleGroupItem>
              <ToggleGroupItem value="obradjeno">{m.videos.sortProcessed}</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        {areaChannels.length > 0 ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
            <span className="w-16 shrink-0 pt-1.5 text-sm text-muted-foreground" id="channel-label">
              {m.videos.channel}
            </span>
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              spacing={1}
              value={channels}
              onValueChange={(values) => setList('kanal', values)}
              aria-labelledby="channel-label"
              className="flex-wrap justify-start"
            >
              {areaChannels.map((channel) => (
                <ToggleGroupItem key={channel.slug} value={channel.slug} className="rounded-full px-3">
                  {channel.name}
                  <span className="text-muted-foreground tabular-nums">{channel.count}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : null}

        {usedTopics.length > 0 ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
            <span className="w-16 shrink-0 pt-1.5 text-sm text-muted-foreground" id="topic-label">
              {m.videos.topic}
            </span>
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              spacing={1}
              value={topics}
              onValueChange={(values) => setList('tema', values)}
              aria-labelledby="topic-label"
              className="flex-wrap justify-start"
            >
              {usedTopics.map((topic) => (
                <ToggleGroupItem key={topic.slug} value={topic.slug} className="rounded-full px-3">
                  {topic.title}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : null}
      </section>

      <div className="mt-8 flex items-center justify-between gap-4 text-sm">
        <p aria-live="polite" className="text-muted-foreground">
          {hasFilters
            ? m.videos.shownOf(filtered.length, m.common.counts.videos(areaVideos.length))
            : m.common.counts.videos(filtered.length)}
        </p>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            {m.videos.clearFilters}
          </Button>
        ) : null}
      </div>
      <Separator className="mt-3" />

      {filtered.length > 0 ? (
        <ol className="divide-y">
          {filtered.map((video) => (
            <VideoEntry key={video.slug} video={video} sortKey={sortKey} activeTopics={topics} onToggleTopic={toggleTopic} />
          ))}
        </ol>
      ) : areaVideos.length === 0 ? (
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">{m.videos.emptyAreaTitle(currentArea.title)}</EmptyTitle>
            <EmptyDescription>{m.videos.emptyAreaDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Empty className="mt-10">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">{m.videos.emptyFilterTitle}</EmptyTitle>
            <EmptyDescription>{m.videos.emptyFilterDescription}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={clearFilters}>
              {m.videos.clearFilters}
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}
