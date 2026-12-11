import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Separator } from '@/components/ui/separator'
import { library, type Video } from '@/content/library'
import { formatDate, m } from '@/i18n'
import { cn } from '@/lib/utils'

function PagerLink({ video, direction }: { video: Video; direction: 'newer' | 'older' }) {
  const isNewer = direction === 'newer'
  return (
    <Link
      to={`/video/${video.slug}`}
      className={cn(
        'group flex flex-col gap-1 rounded-lg p-3 transition-colors hover:bg-muted',
        isNewer ? 'items-start text-left' : 'items-end text-right sm:col-start-2',
      )}
    >
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {isNewer ? <ChevronLeftIcon className="size-3.5" aria-hidden="true" /> : null}
        {isNewer ? m.video.newerVideo : m.video.olderVideo}
        {isNewer ? null : <ChevronRightIcon className="size-3.5" aria-hidden="true" />}
      </span>
      <span className="font-heading text-lg leading-snug font-semibold text-balance group-hover:text-primary">{video.title}</span>
      <span className="text-xs text-muted-foreground">{formatDate(video.published)}</span>
    </Link>
  )
}

export function VideoPager({ video }: { video: Video }) {
  const index = library.videos.findIndex((candidate) => candidate.slug === video.slug)
  const newer = index > 0 ? library.videos[index - 1] : undefined
  const older = index >= 0 ? library.videos[index + 1] : undefined
  if (!newer && !older) return null
  return (
    <nav aria-label={m.video.pagerLabel} className="mt-16">
      <Separator className="mb-4" />
      <div className="grid gap-2 sm:grid-cols-2">
        {newer ? <PagerLink video={newer} direction="newer" /> : null}
        {older ? <PagerLink video={older} direction="older" /> : null}
      </div>
    </nav>
  )
}
