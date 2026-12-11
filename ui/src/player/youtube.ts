import { m } from '@/i18n'

export interface YoutubePlayer {
  seekTo(seconds: number, allowSeekAhead: boolean): void
  playVideo(): void
  pauseVideo(): void
  getCurrentTime(): number
  getPlayerState(): number
  destroy(): void
}

interface YoutubePlayerEvent {
  data: number
  target: YoutubePlayer
}

interface YoutubePlayerOptions {
  events?: {
    onReady?: (event: YoutubePlayerEvent) => void
    onStateChange?: (event: YoutubePlayerEvent) => void
    onError?: (event: YoutubePlayerEvent) => void
  }
}

interface YoutubeNamespace {
  Player: new (element: HTMLIFrameElement, options: YoutubePlayerOptions) => YoutubePlayer
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number; BUFFERING: number }
}

declare global {
  interface Window {
    YT?: YoutubeNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export function parseYoutubeId(url: string | undefined): string | null {
  if (!url) return null
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  const host = parsed.hostname.replace(/^www\.|^m\.|^music\./, '')
  let candidate: string | null = null
  if (host === 'youtu.be') candidate = parsed.pathname.split('/')[1] ?? null
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') candidate = parsed.searchParams.get('v')
    else {
      const match = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(parsed.pathname)
      candidate = match?.[1] ?? null
    }
  }
  return candidate && ID_PATTERN.test(candidate) ? candidate : null
}

export function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
}

export function embedUrl(videoId: string, startSeconds: number): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '1',
    rel: '0',
    playsinline: '1',
    modestbranding: '1',
    start: String(Math.max(0, Math.floor(startSeconds))),
    origin: window.location.origin,
  })
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`
}

const API_URL = 'https://www.youtube.com/iframe_api'
const API_TIMEOUT_MS = 15000
let apiPromise: Promise<YoutubeNamespace> | null = null

export function loadYoutubeApi(): Promise<YoutubeNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise<YoutubeNamespace>((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady
    const timeout = window.setTimeout(() => {
      apiPromise = null
      reject(new Error(m.player.apiTimeout))
    }, API_TIMEOUT_MS)
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout)
      previousReady?.()
      if (window.YT?.Player) resolve(window.YT)
      else reject(new Error(m.player.apiUnavailable))
    }
    const script = document.createElement('script')
    script.src = API_URL
    script.async = true
    script.onerror = () => {
      window.clearTimeout(timeout)
      apiPromise = null
      script.remove()
      reject(new Error(m.player.apiLoadFailed))
    }
    document.head.append(script)
  })
  return apiPromise
}
