export type LinkTarget =
  | { kind: 'external'; href: string }
  | { kind: 'internal'; to: string }
  | { kind: 'unresolved'; href: string }

function normalizeRepoPath(baseFile: string, relative: string): string {
  const baseSegments = baseFile.split('/').slice(0, -1)
  const segments = relative.startsWith('/') ? [] : [...baseSegments]
  for (const segment of relative.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') segments.pop()
    else segments.push(segment)
  }
  return segments.join('/')
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function repoPathToRoute(repoPath: string): string | null {
  const notePath = /^videos\/([^/]+)\/note.md$/i.exec(repoPath)
  if (notePath?.[1]) return `/video/${notePath[1]}`
  const transcriptPath = /^videos\/([^/]+)\/transcript\.md$/i.exec(repoPath)
  if (transcriptPath?.[1]) return `/video/${transcriptPath[1]}?view=transcript`
  const videoFolder = /^videos\/([^/]+)\/?$/i.exec(repoPath)
  if (videoFolder?.[1] && !videoFolder[1].endsWith('.md')) return `/video/${videoFolder[1]}`
  const topicPath = /^topics\/([^/]+)\.md$/i.exec(repoPath)
  if (topicPath?.[1]) return topicPath[1].toLowerCase() === 'readme' ? '/topics' : `/topics/${topicPath[1]}`
  if (/^topics\/?$/i.test(repoPath)) return '/topics'
  if (/^index\.md$/i.test(repoPath) || repoPath === '') return '/'
  return null
}

export function resolveLink(baseFile: string, href: string | undefined): LinkTarget {
  if (!href) return { kind: 'unresolved', href: '' }
  if (/^(https?:|mailto:)/i.test(href)) return { kind: 'external', href }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: 'unresolved', href }
  const [pathPart = ''] = href.split('#')
  if (pathPart === '') return { kind: 'unresolved', href }
  const repoPath = normalizeRepoPath(baseFile, safeDecode(pathPart))
  const route = repoPathToRoute(repoPath)
  return route ? { kind: 'internal', to: route } : { kind: 'unresolved', href }
}

export function videoSlugFromRepoLink(baseFile: string, href: string): string | null {
  const target = resolveLink(baseFile, href)
  if (target.kind !== 'internal') return null
  const match = /^\/video\/([^?]+)/.exec(target.to)
  return match?.[1] ?? null
}
