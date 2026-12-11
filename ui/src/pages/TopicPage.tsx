import { useEffect, useMemo } from 'react'
import { ChevronLeftIcon, PlayCircleIcon } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Markdown } from '@/components/markdown/Markdown'
import { library, type Insight, type Topic } from '@/content/library'
import { formatDate, m } from '@/i18n'
import { scrollBehavior } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { usePageTitle } from '@/app/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

interface InsightGroup {
  key: string
  videoSlug: string | null
  title: string
  insights: Insight[]
}

function groupInsights(topic: Topic): InsightGroup[] {
  const groups = new Map<string, InsightGroup>()
  const multi: Insight[] = []
  const orphan: Insight[] = []
  for (const insight of topic.insights) {
    if (insight.sourceSlugs.length > 1) {
      multi.push(insight)
      continue
    }
    const slug = insight.sourceSlugs[0]
    if (!slug) {
      orphan.push(insight)
      continue
    }
    const group = groups.get(slug) ?? { key: slug, videoSlug: slug, title: library.videoBySlug.get(slug)?.title ?? slug, insights: [] }
    group.insights.push(insight)
    groups.set(slug, group)
  }
  const order = new Map(library.videos.map((video, index) => [video.slug, index]))
  const sorted = [...groups.values()].sort((first, second) => (order.get(first.key) ?? 0) - (order.get(second.key) ?? 0))
  if (multi.length > 0) sorted.push({ key: 'vise-videa', videoSlug: null, title: m.topics.multiVideoGroup, insights: multi })
  if (orphan.length > 0) sorted.push({ key: 'bez-izvora', videoSlug: null, title: m.topics.noSourceGroup, insights: orphan })
  return sorted
}

function SourceLinks({ insight, hideSlug }: { insight: Insight; hideSlug?: string | null }) {
  const sources = insight.sourceSlugs.filter((slug) => slug !== hideSlug)
  if (sources.length === 0) return null
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-muted-foreground">
      <span>{sources.length > 1 ? m.topics.sources : m.topics.source}</span>
      {sources.map((slug) => {
        const video = library.videoBySlug.get(slug)
        return (
          <Link
            key={slug}
            to={`/video/${slug}`}
            className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"
          >
            <PlayCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{video?.title ?? slug}</span>
          </Link>
        )
      })}
    </p>
  )
}

function InsightItem({ insight, topic, hideSlug, highlighted }: { insight: Insight; topic: Topic; hideSlug?: string | null; highlighted: boolean }) {
  return (
    <li id={insight.id} tabIndex={-1} className={cn('scroll-mt-24 rounded-lg py-4', highlighted && 'flash-target')}>
      <Markdown markdown={insight.markdown} basePath={topic.path} className="reading-compact" />
      <SourceLinks insight={insight} hideSlug={hideSlug} />
    </li>
  )
}

export function TopicPage() {
  const { slug = '' } = useParams()
  const topic = library.topicBySlug.get(slug)
  const [params, setParams] = useSearchParams()
  const flat = params.get('view') === 'flat'
  const highlightedId = params.get('highlight')
  const groups = useMemo(() => (topic ? groupInsights(topic) : []), [topic])

  usePageTitle(topic?.title ?? null)

  useEffect(() => {
    if (!highlightedId) return
    const element = document.getElementById(highlightedId)
    if (!element) return
    element.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
    element.focus({ preventScroll: true })
  }, [highlightedId, flat])

  if (!topic) return <NotFoundPage message={m.topics.notFound} />

  const videos = topic.videoSlugs.map((videoSlug) => library.videoBySlug.get(videoSlug)).filter((video) => video !== undefined)

  return (
    <div className="mx-auto w-full max-w-[72rem] px-4 pt-6 pb-20 sm:px-8 sm:pt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-12">
      <div className="min-w-0">
        <nav aria-label={m.topics.breadcrumb} className="mb-8">
          <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground">
            <Link to="/topics">
              <ChevronLeftIcon data-icon="inline-start" />
              {m.topics.allTopics}
            </Link>
          </Button>
        </nav>
        <header className="flex flex-col gap-3">
          <h1 className="font-heading text-[2.4rem] leading-tight font-semibold tracking-[-0.02em] sm:text-5xl">{topic.title}</h1>
          <p className="text-muted-foreground">
            {m.topics.summary(m.common.counts.insights(topic.insights.length), m.common.counts.videos(topic.videoSlugs.length))}
          </p>
        </header>

        {topic.insights.length > 0 ? (
          <div className="mt-8 flex items-center gap-3">
            <span className="text-sm text-muted-foreground" id="insight-view-label">
              {m.topics.view}
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={flat ? 'flat' : 'by-video'}
              aria-labelledby="insight-view-label"
              onValueChange={(value) => {
                if (!value) return
                setParams(
                  (current) => {
                    const next = new URLSearchParams(current)
                    if (value === 'flat') next.set('view', 'flat')
                    else next.delete('view')
                    return next
                  },
                  { replace: true, preventScrollReset: true },
                )
              }}
            >
              <ToggleGroupItem value="by-video">{m.topics.viewByVideo}</ToggleGroupItem>
              <ToggleGroupItem value="flat">{m.topics.viewInOrder}</ToggleGroupItem>
            </ToggleGroup>
          </div>
        ) : null}

        {topic.insights.length === 0 ? (
          <Empty className="mt-10">
            <EmptyHeader>
              <EmptyTitle className="font-heading text-xl">{m.topics.emptyTitle}</EmptyTitle>
              <EmptyDescription>
                {topic.hasFile
                  ? m.topics.emptyWithFile
                  : m.topics.emptyWithoutFile}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : flat ? (
          <ol className="mt-8 divide-y">
            {topic.insights.map((insight) => (
              <InsightItem key={insight.id} insight={insight} topic={topic} highlighted={insight.id === highlightedId} />
            ))}
          </ol>
        ) : (
          <div className="mt-8 flex flex-col gap-12">
            {groups.map((group) => {
              const video = group.videoSlug ? library.videoBySlug.get(group.videoSlug) : undefined
              return (
                <section key={group.key} aria-labelledby={`grupa-${group.key}`}>
                  <header className="flex flex-col gap-1 border-b pb-3">
                    {video ? (
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-primary">{video.channel ?? m.topics.unknownChannel}</span>
                        <span className="ml-3">{formatDate(video.published)}</span>
                      </p>
                    ) : null}
                    <h2 id={`grupa-${group.key}`} className="font-heading text-xl leading-snug font-semibold text-balance">
                      {video ? (
                        <Link to={`/video/${video.slug}`} className="hover:text-primary hover:underline">
                          {group.title}
                        </Link>
                      ) : (
                        group.title
                      )}
                    </h2>
                  </header>
                  <ol className="divide-y">
                    {group.insights.map((insight) => (
                      <InsightItem
                        key={insight.id}
                        insight={insight}
                        topic={topic}
                        hideSlug={group.videoSlug}
                        highlighted={insight.id === highlightedId}
                      />
                    ))}
                  </ol>
                </section>
              )
            })}
          </div>
        )}
      </div>

      <aside className="mt-14 flex flex-col gap-8 lg:sticky lg:top-8 lg:mt-24 lg:self-start" aria-label={m.topics.aside}>
        {videos.length > 0 ? (
          <section>
            <h2 className="mb-3 font-heading text-base font-semibold">{m.topics.videosInTopic}</h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              {videos.map((video) => (
                <li key={video.slug}>
                  <Link to={`/video/${video.slug}`} className="leading-snug hover:text-primary hover:underline">
                    {video.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {topic.related.length > 0 ? (
          <section>
            <Separator className="mb-6 lg:hidden" />
            <h2 className="mb-3 font-heading text-base font-semibold">{m.topics.relatedTopics}</h2>
            <ul className="flex flex-wrap gap-1.5">
              {topic.related.map((related) => (
                <li key={related.slug}>
                  <Badge asChild variant="secondary" className="h-6 px-2.5">
                    <Link to={`/topics/${related.slug}`} title={m.topics.sharedVideos(m.common.counts.videos(related.sharedVideos))}>
                      {library.topicBySlug.get(related.slug)?.title ?? related.slug}
                    </Link>
                  </Badge>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  )
}
