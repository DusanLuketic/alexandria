import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { usePageTitle } from '@/app/usePageTitle'
import { m } from '@/i18n'

export function NotFoundPage({ message = m.errors.notFound.defaultMessage }: { message?: string }) {
  usePageTitle(m.errors.notFound.title)
  return (
    <div className="mx-auto flex min-h-[60svh] w-full max-w-xl items-center px-4">
      <Empty>
        <EmptyHeader>
          <EmptyTitle className="font-heading text-2xl">{m.errors.notFound.title}</EmptyTitle>
          <EmptyDescription>{message}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link to="/">{m.errors.notFound.goToVideos}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
