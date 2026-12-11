import type { Messages } from '../types'

export const sr = {
  embedErrors: {
    invalidId: 'Video ima neispravan ID.',
    unsupported: 'Video ne može da se pusti u ovom pregledaču.',
    removed: 'Video je uklonjen ili je privatan.',
    embeddingBlocked: 'Autor ne dozvoljava ugrađivanje videa.',
    fallback: 'Video trenutno ne može da se pusti.',
  },
  apiTimeout: 'YouTube API se nije učitao na vreme.',
  apiUnavailable: 'YouTube API nije dostupan.',
  apiLoadFailed: 'YouTube API nije moguće učitati.',
  openOnYoutube: 'Otvori na YouTube',
  offlineMessage: 'Video nije dostupan bez interneta. Beleška i transkript rade i dalje.',
  iframeTitle: (title: string) => `YouTube video: ${title}`,
  playFrom: (label: string) => `Pusti video od ${label}`,
  play: 'Pusti video',
  playFromButton: (label: string) => `Pusti od ${label}`,
  miniPlayer: 'Mini plejer',
  backToVideo: 'Vrati se na video',
  closeMiniPlayer: 'Zatvori mini plejer',
}

export const en: Messages<typeof sr> = {
  embedErrors: {
    invalidId: 'The video has an invalid ID.',
    unsupported: 'The video cannot be played in this browser.',
    removed: 'The video was removed or is private.',
    embeddingBlocked: 'The author does not allow embedding this video.',
    fallback: 'The video cannot be played right now.',
  },
  apiTimeout: 'The YouTube API did not load in time.',
  apiUnavailable: 'The YouTube API is not available.',
  apiLoadFailed: 'The YouTube API could not be loaded.',
  openOnYoutube: 'Open on YouTube',
  offlineMessage: 'The video is not available offline. The note and the transcript still work.',
  iframeTitle: (title) => `YouTube video: ${title}`,
  playFrom: (label) => `Play the video from ${label}`,
  play: 'Play the video',
  playFromButton: (label) => `Play from ${label}`,
  miniPlayer: 'Mini player',
  backToVideo: 'Back to the video',
  closeMiniPlayer: 'Close the mini player',
}
