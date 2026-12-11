import { buildLibrary, humanize, type Library } from './libraryModel'
import { noteSources, topicSources, transcriptLoaders } from './sources'

export * from './libraryModel'

export const library: Library = buildLibrary({
  notes: noteSources,
  topics: topicSources,
  transcriptPaths: new Set(transcriptLoaders.keys()),
})

export function topicTitle(slug: string): string {
  return library.topicBySlug.get(slug)?.title ?? humanize(slug)
}
