import { createContext, useContext } from 'react'

export interface VideoMoment {
  videoUrl?: string
  selectedSeconds: number | null
  canPlay: boolean
  playAt: (seconds: number) => void
  showInTranscript: (seconds: number) => void
}

export const VideoMomentContext = createContext<VideoMoment | null>(null)

export function useVideoMoment(): VideoMoment | null {
  return useContext(VideoMomentContext)
}
