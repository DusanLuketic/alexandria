import { useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { usePageTitle } from '@/app/usePageTitle'
import { m } from '@/i18n'

function errorText(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return null
}

function reloadAtHome() {
  window.location.hash = '#/'
  window.location.reload()
}

export function RouteErrorPage() {
  usePageTitle(m.errors.routeError.pageTitle)
  const detail = errorText(useRouteError())
  return (
    <div className="mx-auto flex min-h-[60svh] w-full max-w-xl items-center px-4">
      <Empty>
        <EmptyHeader>
          <EmptyTitle className="font-heading text-2xl">{m.errors.routeError.title}</EmptyTitle>
          <EmptyDescription>{m.errors.routeError.description}</EmptyDescription>
          {detail ? <p className="font-mono text-xs break-all text-muted-foreground">{detail}</p> : null}
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={reloadAtHome}>{m.errors.routeError.goToVideos}</Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
