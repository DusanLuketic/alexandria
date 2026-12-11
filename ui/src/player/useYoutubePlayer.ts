import { useCallback, useEffect, useRef, useState } from 'react'
import { m } from '@/i18n'
import { loadYoutubeApi, type YoutubePlayer } from './youtube'

export type PlayerApiState = 'idle' | 'loading' | 'ready' | 'failed'

export interface YoutubePlayerController {
  activated: boolean
  startSeconds: number
  frameKey: number
  apiState: PlayerApiState
  isPlaying: boolean
  hasPlayed: boolean
  currentTime: number | null
  embedError: string | null
  attachFrame: (frame: HTMLIFrameElement | null) => void
  playAt: (seconds?: number) => void
  pause: () => void
}

const PLAYING = 1
const BUFFERING = 3
const POLL_INTERVAL_MS = 400

const EMBED_ERRORS: Record<number, string> = {
  2: m.player.embedErrors.invalidId,
  5: m.player.embedErrors.unsupported,
  100: m.player.embedErrors.removed,
  101: m.player.embedErrors.embeddingBlocked,
  150: m.player.embedErrors.embeddingBlocked,
}

export function useYoutubePlayer(videoId: string | null, cuedSeconds: number): YoutubePlayerController {
  const [activated, setActivated] = useState(false)
  const [startSeconds, setStartSeconds] = useState(0)
  const [frameKey, setFrameKey] = useState(0)
  const [apiState, setApiState] = useState<PlayerApiState>('idle')
  const [isPlaying, setIsPlaying] = useState(false)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [currentTime, setCurrentTime] = useState<number | null>(null)
  const [embedError, setEmbedError] = useState<string | null>(null)
  const playerRef = useRef<YoutubePlayer | null>(null)
  const pendingSeekRef = useRef<number | null>(null)
  const frameRef = useRef<HTMLIFrameElement | null>(null)

  const [trackedVideo, setTrackedVideo] = useState(videoId)
  if (trackedVideo !== videoId) {
    setTrackedVideo(videoId)
    setActivated(false)
    setApiState('idle')
    setIsPlaying(false)
    setHasPlayed(false)
    setCurrentTime(null)
    setEmbedError(null)
  }

  useEffect(() => {
    playerRef.current = null
    pendingSeekRef.current = null
  }, [videoId])

  const attachFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frameRef.current = frame
    playerRef.current = null
    if (!frame) return
    setApiState('loading')
    loadYoutubeApi()
      .then((api) => {
        if (frameRef.current !== frame) return
        new api.Player(frame, {
          events: {
            onReady: (event) => {
              playerRef.current = event.target
              setApiState('ready')
              const pending = pendingSeekRef.current
              pendingSeekRef.current = null
              if (pending !== null) {
                event.target.seekTo(pending, true)
                event.target.playVideo()
              }
            },
            onStateChange: (event) => {
              const playing = event.data === PLAYING || event.data === BUFFERING
              setIsPlaying(playing)
              if (playing) setHasPlayed(true)
            },
            onError: (event) => {
              setEmbedError(EMBED_ERRORS[event.data] ?? m.player.embedErrors.fallback)
            },
          },
        })
      })
      .catch(() => {
        if (frameRef.current === frame) setApiState('failed')
      })
  }, [])

  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setInterval(() => {
      const player = playerRef.current
      if (!player) return
      try {
        setCurrentTime(player.getCurrentTime())
      } catch {
        setCurrentTime(null)
      }
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [isPlaying])

  const playAt = useCallback(
    (seconds?: number) => {
      if (!videoId) return
      const target = Math.max(0, Math.floor(seconds ?? cuedSeconds))
      setEmbedError(null)
      if (!activated) {
        setStartSeconds(target)
        setCurrentTime(target)
        setActivated(true)
        setHasPlayed(true)
        return
      }
      const player = playerRef.current
      if (player) {
        player.seekTo(target, true)
        player.playVideo()
        setCurrentTime(target)
        return
      }
      if (apiState === 'failed') {
        setStartSeconds(target)
        setCurrentTime(target)
        setFrameKey((key) => key + 1)
        return
      }
      pendingSeekRef.current = target
    },
    [activated, apiState, cuedSeconds, videoId],
  )

  const pause = useCallback(() => {
    try {
      playerRef.current?.pauseVideo()
    } catch {
      setIsPlaying(false)
    }
  }, [])

  return {
    activated,
    startSeconds,
    frameKey,
    apiState,
    isPlaying,
    hasPlayed,
    currentTime,
    embedError,
    attachFrame,
    playAt,
    pause,
  }
}
