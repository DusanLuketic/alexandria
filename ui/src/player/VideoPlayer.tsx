import { useEffect, useRef, useState } from 'react'
import { ArrowUpIcon, ExternalLinkIcon, PlayIcon, WifiOffIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatTimestamp, youtubeLinkAt } from '@/content/timestamps'
import { m } from '@/i18n'
import { scrollBehavior, useOnlineStatus } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import type { YoutubePlayerController } from './useYoutubePlayer'
import { embedUrl, thumbnailUrl } from './youtube'

interface VideoPlayerProps {
  videoId: string
  title: string
  youtubeUrl: string
  cuedSeconds: number
  controller: YoutubePlayerController
  onDockedChange?: (docked: boolean) => void
}

function UnavailableState({ youtubeUrl, message, offline }: { youtubeUrl: string; message: string; offline: boolean }) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 bg-muted px-6 text-center">
      {offline ? <WifiOffIcon className="size-6 text-muted-foreground" aria-hidden="true" /> : null}
      <p className="max-w-sm text-sm text-foreground">{message}</p>
      <Button asChild variant="outline" size="sm">
        <a href={youtubeUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLinkIcon data-icon="inline-start" />
          {m.player.openOnYoutube}
        </a>
      </Button>
    </div>
  )
}

export function VideoPlayer({ videoId, title, youtubeUrl, cuedSeconds, controller, onDockedChange }: VideoPlayerProps) {
  const online = useOnlineStatus()
  const { frameKey, attachFrame, startSeconds } = controller
  const placeholderRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(true)
  const [dismissed, setDismissed] = useState(false)
  const [thumbnailFailed, setThumbnailFailed] = useState(false)

  useEffect(() => {
    const placeholder = placeholderRef.current
    if (!placeholder) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry?.isIntersecting ?? true
        setInView(visible)
        if (visible) setDismissed(false)
      },
      { threshold: 0.35 },
    )
    observer.observe(placeholder)
    return () => observer.disconnect()
  }, [])

  const docked = controller.activated && controller.hasPlayed && !inView && !dismissed && online

  useEffect(() => {
    onDockedChange?.(docked)
  }, [docked, onDockedChange])

  const returnToPlayer = () => {
    placeholderRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
  }

  const closeMiniPlayer = () => {
    controller.pause()
    setDismissed(true)
  }

  const cuedLabel = cuedSeconds > 0 ? formatTimestamp(cuedSeconds) : null
  const timedLink = youtubeLinkAt(youtubeUrl, cuedSeconds > 0 ? cuedSeconds : undefined) ?? youtubeUrl

  let content
  if (!online) {
    content = <UnavailableState youtubeUrl={timedLink} offline message={m.player.offlineMessage} />
  } else if (controller.embedError) {
    content = <UnavailableState youtubeUrl={timedLink} offline={false} message={controller.embedError} />
  } else if (controller.activated) {
    content = (
      <iframe
        key={frameKey}
        ref={attachFrame}
        src={embedUrl(videoId, startSeconds)}
        title={m.player.iframeTitle(title)}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="size-full border-0"
      />
    )
  } else {
    content = (
      <button
        type="button"
        onClick={() => controller.playAt(cuedSeconds)}
        className="group/facade relative flex size-full items-center justify-center overflow-hidden bg-muted"
        aria-label={cuedLabel ? m.player.playFrom(cuedLabel) : m.player.play}
      >
        {!thumbnailFailed ? (
          <img
            src={thumbnailUrl(videoId)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setThumbnailFailed(true)}
            className="absolute inset-0 size-full object-cover opacity-90 transition-opacity group-hover/facade:opacity-100"
          />
        ) : null}
        <span className="absolute inset-0 bg-linear-to-t from-black/45 via-black/5 to-transparent" aria-hidden="true" />
        <span className="relative flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-lg transition-transform group-hover/facade:scale-[1.03]">
          <PlayIcon className="size-4 fill-current" aria-hidden="true" />
          {cuedLabel ? m.player.playFromButton(cuedLabel) : m.player.play}
        </span>
      </button>
    )
  }

  return (
    <div ref={placeholderRef} className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
      <div
        className={cn(
          'bg-card',
          docked
            ? 'fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 w-[min(46vw,13rem)] overflow-hidden rounded-lg border shadow-2xl sm:w-80 xl:right-6 xl:bottom-6 xl:w-[21rem]'
            : 'absolute inset-0',
        )}
        role={docked ? 'region' : undefined}
        aria-label={docked ? m.player.miniPlayer : undefined}
      >
        {docked ? (
          <div className="flex items-center justify-between gap-1 border-b bg-popover px-1.5 py-1">
            <Button variant="ghost" size="xs" onClick={returnToPlayer} className="min-w-0">
              <ArrowUpIcon data-icon="inline-start" />
              <span className="truncate">{m.player.backToVideo}</span>
            </Button>
            <Button variant="ghost" size="icon-xs" onClick={closeMiniPlayer} aria-label={m.player.closeMiniPlayer}>
              <XIcon />
            </Button>
          </div>
        ) : null}
        <div className={cn(docked ? 'aspect-video w-full' : 'size-full')}>{content}</div>
      </div>
    </div>
  )
}
