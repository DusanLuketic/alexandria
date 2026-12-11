import { MegaphoneIcon, TriangleAlertIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { Video } from '@/content/library'
import { m } from '@/i18n'
import { RemoveVideoAction } from './RemoveVideoAction'

function PartialMarketingBanner({ video }: { video: Video }) {
  return (
    <Alert className="mb-8 gap-y-1 rounded-xl border-2 border-l-4 border-warning bg-warning/15 px-4 py-4 sm:px-5 has-[>svg]:gap-x-3 *:[svg:not([class*='size-'])]:size-6">
      <TriangleAlertIcon className="text-warning-foreground" />
      <AlertTitle className="text-lg leading-snug font-bold text-warning-foreground sm:text-xl">{m.jobs.marketing.partialTitle}</AlertTitle>
      <AlertDescription className="text-base text-foreground">
        {video.marketingReason ? `${video.marketingReason} ` : ''}{m.jobs.marketing.partialText}
      </AlertDescription>
    </Alert>
  )
}

export function MarketingBanner({ video }: { video: Video }) {
  if (video.marketing === 'delimicno') return <PartialMarketingBanner video={video} />
  return (
    <Alert
      variant="destructive"
      className="mb-8 gap-y-1 rounded-xl border-2 border-l-4 border-destructive bg-destructive/15 px-4 py-4 sm:px-5 has-[>svg]:gap-x-3 *:data-[slot=alert-description]:text-foreground *:[svg:not([class*='size-'])]:size-6"
    >
      <MegaphoneIcon />
      <AlertTitle className="text-lg leading-snug font-bold sm:text-xl">{m.jobs.marketing.fullTitle}</AlertTitle>
      <AlertDescription className="text-base text-foreground">
        {video.marketingReason ? `${video.marketingReason} ` : ''}{m.jobs.marketing.fullText}
      </AlertDescription>
      <div className="col-start-2 mt-3">
        <RemoveVideoAction folder={video.slug} />
      </div>
    </Alert>
  )
}
