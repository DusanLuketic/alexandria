import { createHashRouter } from 'react-router'
import { ImprovementsPage } from '@/pages/ImprovementsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { TopicPage } from '@/pages/TopicPage'
import { TopicsPage } from '@/pages/TopicsPage'
import { VideosPage } from '@/pages/VideosPage'
import { SearchPage } from '@/search/SearchPage'
import { VideoPage } from '@/video/VideoPage'
import { AppShell } from './AppShell'

export const router = createHashRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <VideosPage /> },
      { path: 'video/:slug', element: <VideoPage /> },
      { path: 'topics', element: <TopicsPage /> },
      { path: 'topics/:slug', element: <TopicPage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'improvements', element: <ImprovementsPage /> },
      { path: 'improvements/:project', element: <ImprovementsPage /> },
      ...(import.meta.env.DEV ? [{ path: 'settings', element: <SettingsPage /> }] : []),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
