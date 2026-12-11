export interface VideoPathOptions {
  seconds?: number | null
  transcript?: boolean
  transcriptQuery?: string
}

export function videoPath(slug: string, options: VideoPathOptions = {}): string {
  const params = new URLSearchParams()
  if (options.transcript) params.set('view', 'transcript')
  if (options.seconds !== undefined && options.seconds !== null) params.set('t', String(Math.floor(options.seconds)))
  if (options.transcriptQuery) params.set('find', options.transcriptQuery)
  const query = params.toString()
  return `/video/${slug}${query ? `?${query}` : ''}`
}

export function topicPath(slug: string, insightId?: string): string {
  return insightId ? `/topics/${slug}?highlight=${encodeURIComponent(insightId)}` : `/topics/${slug}`
}

export function improvementsPath(projectKey?: string, proposalId?: string): string {
  if (!projectKey) return '/improvements'
  return proposalId ? `/improvements/${projectKey}?proposal=${encodeURIComponent(proposalId)}` : `/improvements/${projectKey}`
}

export type SearchScope = 'all' | 'notes' | 'topics' | 'improvements' | 'transcripts'

export const SEARCH_SCOPES: SearchScope[] = ['all', 'notes', 'topics', 'improvements', 'transcripts']

export function isSearchScope(value: string | null): value is SearchScope {
  return value !== null && (SEARCH_SCOPES as string[]).includes(value)
}

export function searchPath(query: string, scope: SearchScope = 'all'): string {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  if (scope !== 'all') params.set('scope', scope)
  const search = params.toString()
  return `/search${search ? `?${search}` : ''}`
}
