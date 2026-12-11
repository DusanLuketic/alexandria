import MiniSearch from 'minisearch'
import { improvementProjects } from '@/content/improvements'
import { library } from '@/content/library'
import { foldForSearch, stripMarkdown } from '@/content/text'
import { matchesAll, normalizeForMatching, type ParsedQuery } from './query'

export type SearchKind = 'video' | 'topic' | 'insight' | 'note' | 'proposal'

export interface SearchDocument {
  id: string
  kind: SearchKind
  title: string
  text: string
  videoSlug?: string
  topicSlug?: string
  insightId?: string
  projectKey?: string
  proposalId?: string
  seconds?: number | null
  context?: string
}

export interface SearchHit {
  document: SearchDocument
  terms: string[]
  score: number
}

export interface LibraryHits {
  videos: SearchHit[]
  topics: SearchHit[]
  noteInsights: SearchHit[]
  topicInsights: SearchHit[]
  proposals: SearchHit[]
}

function createIndex() {
  return new MiniSearch<SearchDocument>({
    fields: ['title', 'text'],
    storeFields: ['kind', 'title', 'text', 'videoSlug', 'topicSlug', 'insightId', 'projectKey', 'proposalId', 'seconds', 'context'],
    processTerm: (term) => {
      const folded = foldForSearch(term)
      return folded.length > 0 ? folded : null
    },
  })
}

function paragraphsOf(markdown: string): string[] {
  return markdown
    .split(/\n\s*\n/)
    .filter((block) => !/^\s*([-*+]\s|#)/.test(block))
    .map((block) => stripMarkdown(block))
    .filter((block) => block.length > 0)
}

function baseDocuments(): SearchDocument[] {
  const documents: SearchDocument[] = []
  for (const video of library.videos) {
    documents.push({
      id: `video:${video.slug}`,
      kind: 'video',
      title: video.title,
      text: [video.channel ?? '', video.essence].join(' ').trim(),
      videoSlug: video.slug,
    })
    if (!video.note) continue
    video.note.bullets.forEach((bullet, position) => {
      documents.push({
        id: `note:${video.slug}:${position}`,
        kind: 'note',
        title: '',
        text: bullet.text,
        videoSlug: video.slug,
        seconds: bullet.seconds,
        context: bullet.sectionTitle ?? undefined,
      })
    })
    for (const section of video.note.sections) {
      paragraphsOf(section.markdown).forEach((paragraph, position) => {
        documents.push({
          id: `note-paragraph:${video.slug}:${section.id}:${position}`,
          kind: 'note',
          title: '',
          text: paragraph,
          videoSlug: video.slug,
          seconds: null,
          context: section.title ?? undefined,
        })
      })
    }
  }
  for (const topic of library.topics) {
    documents.push({ id: `topic:${topic.slug}`, kind: 'topic', title: topic.title, text: '', topicSlug: topic.slug })
    for (const insight of topic.insights) {
      documents.push({
        id: `insight:${insight.id}`,
        kind: 'insight',
        title: '',
        text: insight.text,
        topicSlug: topic.slug,
        insightId: insight.id,
        videoSlug: insight.sourceSlugs[0],
      })
    }
  }
  for (const project of improvementProjects) {
    for (const proposal of project.proposals) {
      documents.push({
        id: `proposal:${project.key}:${proposal.id}`,
        kind: 'proposal',
        title: proposal.title,
        text: proposal.text,
        projectKey: project.key,
        proposalId: proposal.id,
        videoSlug: proposal.videoSlugs[0],
        context: project.title,
      })
    }
  }
  return documents
}

let index: MiniSearch<SearchDocument> | null = null

function getIndex(): MiniSearch<SearchDocument> {
  if (!index) {
    index = createIndex()
    index.addAll(baseDocuments())
  }
  return index
}

function toDocument(result: Record<string, unknown>): SearchDocument {
  return {
    id: String(result.id),
    kind: result.kind as SearchKind,
    title: (result.title as string | undefined) ?? '',
    text: (result.text as string | undefined) ?? '',
    videoSlug: result.videoSlug as string | undefined,
    topicSlug: result.topicSlug as string | undefined,
    insightId: result.insightId as string | undefined,
    projectKey: result.projectKey as string | undefined,
    proposalId: result.proposalId as string | undefined,
    seconds: result.seconds as number | null | undefined,
    context: result.context as string | undefined,
  }
}

export function searchLibrary(query: ParsedQuery, limit = Number.POSITIVE_INFINITY): LibraryHits {
  const grouped: LibraryHits = { videos: [], topics: [], noteInsights: [], topicInsights: [], proposals: [] }
  if (query.isEmpty) return grouped
  const prefixTerms = new Set(query.terms.filter((term) => term.prefix).map((term) => term.text.split(' ').pop()))
  const searchText = query.words.join(' ')
  const results = getIndex().search(searchText, {
    boost: { title: 3 },
    combineWith: 'AND',
    prefix: (term) => prefixTerms.has(term),
    fuzzy: (term) => (term.length > 5 && !prefixTerms.has(term) ? 0.15 : false),
  })
  const hasPhrase = query.terms.some((term) => term.kind === 'phrase')
  for (const result of results) {
    const document = toDocument(result)
    if (hasPhrase && !matchesAll(normalizeForMatching(`${document.title} ${document.text}`), { ...query, terms: query.terms.filter((term) => term.kind === 'phrase') })) {
      continue
    }
    const hit: SearchHit = { document, terms: result.terms, score: result.score }
    const bucket =
      document.kind === 'video'
        ? grouped.videos
        : document.kind === 'topic'
          ? grouped.topics
          : document.kind === 'note'
            ? grouped.noteInsights
            : document.kind === 'proposal'
              ? grouped.proposals
              : grouped.topicInsights
    if (bucket.length < limit) bucket.push(hit)
  }
  return grouped
}
