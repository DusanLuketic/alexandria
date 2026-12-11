import { useState } from 'react'
import { PlayIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { parseYoutubeId, thumbnailUrl } from './youtube'

interface VideoThumbnailProps {
  url?: string
  className?: string
}

export function VideoThumbnail({ url, className }: VideoThumbnailProps) {
  const [failed, setFailed] = useState(false)
  const videoId = parseYoutubeId(url)
  const showImage = videoId !== null && !failed

  return (
    <div className={cn('relative aspect-video w-full overflow-hidden rounded-lg bg-muted', className)}>
      {showImage ? (
        <img
          src={thumbnailUrl(videoId)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground" aria-hidden="true">
          <PlayIcon className="size-5" />
        </div>
      )}
    </div>
  )
}
