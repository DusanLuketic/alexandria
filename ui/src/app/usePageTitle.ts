import { useEffect } from 'react'
import { m } from '@/i18n'

export function usePageTitle(title: string | null) {
  useEffect(() => {
    document.title = title ? `${title} | ${m.app.appName}` : m.app.appName
  }, [title])
}
