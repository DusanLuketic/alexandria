import type { MouseEvent } from 'react'
import { ScrollTextIcon } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatTimestamp, youtubeLinkAt } from '@/content/timestamps'
import { m } from '@/i18n'
import { cn } from '@/lib/utils'
import { useVideoMoment } from './videoMoment'

interface TimestampChipProps {
  seconds: number
}

export function TimestampChip({ seconds }: TimestampChipProps) {
  const moment = useVideoMoment()
  const label = formatTimestamp(seconds)

  if (!moment) {
    return <span className="font-sans text-[0.82em] text-muted-foreground tabular-nums">{label}</span>
  }

  const youtubeHref = youtubeLinkAt(moment.videoUrl, seconds)
  const isActive = moment.selectedSeconds === seconds

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if ((event.ctrlKey || event.metaKey) && youtubeHref) {
      window.open(youtubeHref, '_blank', 'noopener,noreferrer')
      return
    }
    if (moment.canPlay) moment.playAt(seconds)
    else moment.showInTranscript(seconds)
  }

  const primaryLabel = moment.canPlay ? m.components.playFromMoment(label) : m.components.showInTranscriptAt(label)

  return (
    <span className="inline-flex items-center gap-px align-baseline whitespace-nowrap">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            data-timestamp=""
            data-active={isActive}
            onClick={handleClick}
            aria-label={primaryLabel}
            className={cn(
              'relative -top-px rounded-md px-1.5 py-px font-sans text-[0.78em] font-medium tabular-nums transition-colors',
              'bg-accent text-accent-foreground hover:bg-primary hover:text-primary-foreground',
              'data-[active=true]:bg-primary data-[active=true]:text-primary-foreground',
            )}
          >
            {label}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          {moment.canPlay ? m.components.playHere : m.components.showInTranscript}
          {youtubeHref ? m.components.youtubeHint : ''}
        </TooltipContent>
      </Tooltip>
      {moment.canPlay ? (
        <button
          type="button"
          onClick={() => moment.showInTranscript(seconds)}
          aria-label={m.components.showInTranscriptFrom(label)}
          title={m.components.showInTranscript}
          className="relative -top-px inline-flex size-5 items-center justify-center rounded-md text-muted-foreground opacity-60 transition-opacity hover:text-primary hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-90"
        >
          <ScrollTextIcon className="size-3" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  )
}
