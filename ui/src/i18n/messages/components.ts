import type { Messages } from '../types'

export const sr = {
  orderCopied: 'Nalog je kopiran. Nalepi ga u sesiju agenta.',
  copyFailed: 'Kopiranje nije uspelo. Kopiraj nalog ručno iz polja.',
  orderLabel: 'Nalog za agenta',
  statusNotSaved: 'Status nije sačuvan.',
  ticketSyncFailed: 'Usklađivanje sa tiketima nije uspelo.',
  unverifiedTitle: 'Tvrdnju nismo proverili',
  playHere: 'Pusti ovde',
  showInTranscript: 'Prikaži u transkriptu',
  youtubeHint: ' (Ctrl+klik: YouTube)',
  playFromMoment: (label: string) => `${label}: pusti video od ovog trenutka`,
  showInTranscriptAt: (label: string) => `${label}: prikaži u transkriptu`,
  showInTranscriptFrom: (label: string) => `Prikaži u transkriptu od ${label}`,
}

export const en: Messages<typeof sr> = {
  orderCopied: 'The order is copied. Paste it into the agent session.',
  copyFailed: 'Copying failed. Copy the order by hand from the field.',
  orderLabel: 'Order for the agent',
  statusNotSaved: 'The status was not saved.',
  ticketSyncFailed: 'Syncing with the tickets failed.',
  unverifiedTitle: 'We have not verified this claim',
  playHere: 'Play here',
  showInTranscript: 'Show in the transcript',
  youtubeHint: ' (Ctrl+click: YouTube)',
  playFromMoment: (label) => `${label}: play the video from this moment`,
  showInTranscriptAt: (label) => `${label}: show in the transcript`,
  showInTranscriptFrom: (label) => `Show in the transcript from ${label}`,
}
