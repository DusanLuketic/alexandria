import { videoSlugFromRepoLink } from './links'
import { DEFAULT_VIDEO_AREA, parseNote, type MarketingKind, type ParsedNote, type VideoArea } from './notes'
import { slugify, stripMarkdown } from './text'

export interface Video {
  slug: string
  notePath: string
  transcriptPath: string
  title: string
  titleIsDerived: boolean
  channel: string | null
  channelSlug: string | null
  url?: string
  published?: string
  processed?: string
  duration?: string
  area: VideoArea
  topics: string[]
  note: ParsedNote | null
  hasTranscript: boolean
  essence: string
  marketing: MarketingKind | null
  marketingReason: string
}

export interface Insight {
  id: string
  topicSlug: string
  position: number
  markdown: string
  text: string
  sourceSlugs: string[]
}

export interface RelatedTopic {
  slug: string
  sharedVideos: number
}

export interface Topic {
  slug: string
  title: string
  path: string
  hasFile: boolean
  intro: string
  insights: Insight[]
  videoSlugs: string[]
  related: RelatedTopic[]
}

export interface Channel {
  slug: string
  name: string
  count: number
}

export interface LibrarySources {
  notes: ReadonlyMap<string, string>
  topics: ReadonlyMap<string, string>
  transcriptPaths: ReadonlySet<string>
}

export interface Library {
  videos: Video[]
  videoBySlug: Map<string, Video>
  topics: Topic[]
  topicBySlug: Map<string, Topic>
  channels: Channel[]
}

const TEMPLATE_FOLDER = /^_/

function folderOf(repoPath: string): string | null {
  const match = /^videos\/([^/]+)\//.exec(repoPath)
  return match?.[1] ?? null
}

export function humanize(text: string): string {
  const words = text.split('-').filter(Boolean).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function dateFromFolder(folder: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(folder)
  return match?.[1]
}

function deriveFromFolder(folder: string, knownChannels: Map<string, string>) {
  const rest = folder.replace(/^\d{4}-\d{2}-\d{2}-?/, '')
  const channelSlugs = [...knownChannels.keys()].sort((first, second) => second.length - first.length)
  const channelSlug = channelSlugs.find((candidate) => rest === candidate || rest.startsWith(`${candidate}-`))
  if (channelSlug) {
    const titlePart = rest.slice(channelSlug.length + 1)
    return {
      title: humanize(titlePart || rest),
      channel: knownChannels.get(channelSlug) ?? null,
      channelSlug,
    }
  }
  return { title: humanize(rest || folder), channel: null, channelSlug: null }
}

function compareDescending(first?: string, second?: string): number {
  return (second ?? '').localeCompare(first ?? '')
}

function buildVideos(sources: LibrarySources): Video[] {
  const folders = new Set<string>()
  for (const path of [...sources.notes.keys(), ...sources.transcriptPaths]) {
    const folder = folderOf(path)
    if (folder && !TEMPLATE_FOLDER.test(folder)) folders.add(folder)
  }

  const parsedNotes = new Map<string, ParsedNote>()
  const knownChannels = new Map<string, string>()
  for (const folder of folders) {
    const source = sources.notes.get(`videos/${folder}/note.md`)
    if (source === undefined) continue
    const note = parseNote(source)
    parsedNotes.set(folder, note)
    if (note.channel) knownChannels.set(slugify(note.channel), note.channel)
  }

  const videos: Video[] = []
  for (const folder of folders) {
    const note = parsedNotes.get(folder) ?? null
    const derived = deriveFromFolder(folder, knownChannels)
    const title = note?.title ?? note?.heading
    const channel = note?.channel ?? derived.channel
    videos.push({
      slug: folder,
      notePath: `videos/${folder}/note.md`,
      transcriptPath: `videos/${folder}/transcript.md`,
      title: title ?? derived.title,
      titleIsDerived: !title,
      channel,
      channelSlug: channel ? slugify(channel) : null,
      url: note?.url,
      published: note?.published ?? dateFromFolder(folder),
      processed: note?.processed,
      duration: note?.duration,
      area: note?.area ?? DEFAULT_VIDEO_AREA,
      topics: note?.topics ?? [],
      note,
      hasTranscript: sources.transcriptPaths.has(`videos/${folder}/transcript.md`),
      essence: note?.essence ?? '',
      marketing: note?.marketing ?? null,
      marketingReason: note?.marketingReason ?? '',
    })
  }

  return videos.sort(
    (first, second) => compareDescending(first.published, second.published) || first.title.localeCompare(second.title, 'sr'),
  )
}

function collectBulletBlocks(body: string): { intro: string; bullets: string[] } {
  const bullets: string[] = []
  const introLines: string[] = []
  let current: string[] | null = null
  for (const line of body.split('\n')) {
    const bullet = /^[-*+]\s+(.*)$/.exec(line)
    if (bullet) {
      if (current) bullets.push(current.join('\n'))
      current = [bullet[1] ?? '']
      continue
    }
    if (current && (/^\s+\S/.test(line) || line.trim() === '')) {
      if (line.trim() !== '') current.push(line.trim())
      continue
    }
    if (current) {
      bullets.push(current.join('\n'))
      current = null
    }
    if (!/^#\s/.test(line)) introLines.push(line)
  }
  if (current) bullets.push(current.join('\n'))
  return { intro: introLines.join('\n').trim(), bullets }
}

const SOURCE_MARKER = /\s*Izvori?\s*:\s*/gi
const LINK_PATTERN = /\[[^\]]*\]\(([^)\s]+)[^)]*\)/g

function linkedVideoSlugs(basePath: string, markdown: string): string[] {
  const slugs: string[] = []
  for (const match of markdown.matchAll(LINK_PATTERN)) {
    const slug = videoSlugFromRepoLink(basePath, match[1] ?? '')
    if (slug && !slugs.includes(slug)) slugs.push(slug)
  }
  return slugs
}

function parseInsight(topicSlug: string, path: string, raw: string, position: number): Insight {
  const markers = [...raw.matchAll(SOURCE_MARKER)]
  const lastMarker = markers[markers.length - 1]
  let markdown = raw
  let sourceSlugs: string[] = []
  if (lastMarker?.index !== undefined) {
    const sourcePart = raw.slice(lastMarker.index + lastMarker[0].length)
    const fromSourcePart = linkedVideoSlugs(path, sourcePart)
    if (fromSourcePart.length > 0) {
      markdown = raw.slice(0, lastMarker.index).trim()
      sourceSlugs = fromSourcePart
    }
  }
  if (sourceSlugs.length === 0) sourceSlugs = linkedVideoSlugs(path, raw)
  return {
    id: `${topicSlug}-${position + 1}`,
    topicSlug,
    position,
    markdown,
    text: stripMarkdown(markdown),
    sourceSlugs,
  }
}

function buildTopics(videos: Video[], topicSources: ReadonlyMap<string, string>): Topic[] {
  const topics = new Map<string, Topic>()

  for (const [path, source] of topicSources) {
    const fileName = /^topics\/([^/]+)\.md$/.exec(path)?.[1]
    if (!fileName || fileName.toLowerCase() === 'readme') continue
    const slug = fileName
    const body = source.replace(/\r\n?/g, '\n')
    const heading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim()
    const { intro, bullets } = collectBulletBlocks(body)
    const insights = bullets.map((raw, position) => parseInsight(slug, path, raw, position))
    topics.set(slug, {
      slug,
      title: heading ? stripMarkdown(heading) : humanize(slug),
      path,
      hasFile: true,
      intro,
      insights,
      videoSlugs: [],
      related: [],
    })
  }

  const videoSlugSet = new Set(videos.map((video) => video.slug))
  const videosByTopic = new Map<string, Set<string>>()
  const link = (topicSlug: string, videoSlug: string) => {
    if (!videoSlugSet.has(videoSlug)) return
    const set = videosByTopic.get(topicSlug) ?? new Set<string>()
    set.add(videoSlug)
    videosByTopic.set(topicSlug, set)
  }

  for (const video of videos) {
    for (const topicSlug of video.topics) {
      if (!topics.has(topicSlug)) {
        topics.set(topicSlug, {
          slug: topicSlug,
          title: humanize(topicSlug),
          path: `topics/${topicSlug}.md`,
          hasFile: false,
          intro: '',
          insights: [],
          videoSlugs: [],
          related: [],
        })
      }
      link(topicSlug, video.slug)
    }
  }
  for (const topic of topics.values()) {
    for (const insight of topic.insights) for (const videoSlug of insight.sourceSlugs) link(topic.slug, videoSlug)
  }

  const order = new Map(videos.map((video, index) => [video.slug, index]))
  for (const topic of topics.values()) {
    topic.videoSlugs = [...(videosByTopic.get(topic.slug) ?? [])].sort(
      (first, second) => (order.get(first) ?? 0) - (order.get(second) ?? 0),
    )
  }

  for (const topic of topics.values()) {
    const own = new Set(topic.videoSlugs)
    const related: RelatedTopic[] = []
    for (const other of topics.values()) {
      if (other.slug === topic.slug) continue
      const sharedVideos = other.videoSlugs.filter((slug) => own.has(slug)).length
      if (sharedVideos > 0) related.push({ slug: other.slug, sharedVideos })
    }
    topic.related = related.sort((first, second) => second.sharedVideos - first.sharedVideos || first.slug.localeCompare(second.slug))
  }

  return [...topics.values()].sort((first, second) => first.title.localeCompare(second.title, 'sr'))
}

export function buildChannels(videos: Video[]): Channel[] {
  const channels = new Map<string, Channel>()
  for (const video of videos) {
    if (!video.channel || !video.channelSlug) continue
    const existing = channels.get(video.channelSlug)
    if (existing) existing.count += 1
    else channels.set(video.channelSlug, { slug: video.channelSlug, name: video.channel, count: 1 })
  }
  return [...channels.values()].sort((first, second) => first.name.localeCompare(second.name, 'sr'))
}

export function buildLibrary(sources: LibrarySources): Library {
  const videos = buildVideos(sources)
  const topics = buildTopics(videos, sources.topics)
  return {
    videos,
    videoBySlug: new Map(videos.map((video) => [video.slug, video])),
    topics,
    topicBySlug: new Map(topics.map((topic) => [topic.slug, topic])),
    channels: buildChannels(videos),
  }
}
