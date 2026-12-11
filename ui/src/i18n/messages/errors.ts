import type { Messages } from '../types'

export const sr = {
  notFound: {
    title: 'Nije pronađeno',
    defaultMessage: 'Ova stranica ne postoji.',
    goToVideos: 'Idi na sve videe',
  },
  routeError: {
    pageTitle: 'Greška',
    title: 'Stranica ne može da se prikaže',
    description: 'Aplikacija će se ponovo učitati i otvoriti spisak videa.',
    goToVideos: 'Idi na sve videe',
  },
}

export const en: Messages<typeof sr> = {
  notFound: {
    title: 'Not found',
    defaultMessage: 'This page does not exist.',
    goToVideos: 'Go to all videos',
  },
  routeError: {
    pageTitle: 'Error',
    title: 'This page cannot be shown',
    description: 'The app will reload and open the list of videos.',
    goToVideos: 'Go to all videos',
  },
}
