import { useEffect } from 'react'
import { toast } from 'sonner'
import { m } from '@/i18n'
import { useRegisterSW } from 'virtual:pwa-register/react'

const OFFLINE_READY_KEY = 'alexandria-offline-spremno'
const UPDATE_CHECK_INTERVAL_MS = 60 * 1000

function alreadyAnnounced(): boolean {
  try {
    return window.localStorage.getItem(OFFLINE_READY_KEY) === '1'
  } catch {
    return false
  }
}

function rememberAnnounced() {
  try {
    window.localStorage.setItem(OFFLINE_READY_KEY, '1')
  } catch {
    return
  }
}

function reloadWhenNewVersionTakesOver() {
  if (!('serviceWorker' in navigator)) return
  let previousController = navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const replacedOldVersion = previousController !== null
    previousController = navigator.serviceWorker.controller
    if (!replacedOldVersion || reloading) return
    reloading = true
    window.location.reload()
  })
}

reloadWhenNewVersionTakesOver()

function checkForUpdates(registration: ServiceWorkerRegistration) {
  if (registration.installing || !navigator.onLine) return
  void registration.update().catch(() => undefined)
}

function watchForUpdates(registration: ServiceWorkerRegistration | undefined) {
  if (!registration) return
  window.setInterval(() => checkForUpdates(registration), UPDATE_CHECK_INTERVAL_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdates(registration)
  })
}

export function PwaUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => watchForUpdates(registration),
  })

  useEffect(() => {
    if (!offlineReady) return
    if (!alreadyAnnounced()) {
      rememberAnnounced()
      toast.success(m.app.offlineReady.title, {
        description: m.app.offlineReady.description,
      })
    }
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  return null
}
