import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from '@/app/router'
import { m, uiLanguage } from '@/i18n'
import { initTheme } from '@/lib/theme'
import { initInstallPrompt } from '@/pwa/installPrompt'
import './index.css'

document.documentElement.lang = uiLanguage === 'sr' ? 'sr-Latn' : 'en'

document.querySelector('meta[name="description"]')?.setAttribute('content', m.app.metaDescription)

initTheme()
initInstallPrompt()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error(m.app.missingRoot)

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
