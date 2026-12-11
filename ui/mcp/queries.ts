import type { ImprovementProject, Proposal } from '../src/content/improvementModel'
import type { Library, Topic, Video } from '../src/content/libraryModel'
import { VIDEO_AREAS, type MarketingKind, type VideoArea } from '../src/content/notes'
import { DEFAULT_VIEW_STATUS, PROPOSAL_STATUSES, isShownByDefault, type ProposalStatus } from '../src/content/proposalBlocks'
import { foldForSearch, slugify } from '../src/content/text'
import { parseTimestamp } from '../src/content/timestamps'
import type { ParsedTranscript } from '../src/content/transcripts'
import type { LibrarySnapshot } from './libraryFiles'

export interface VideoFilter {
  query?: string
  channel?: string
  topic?: string
  area?: VideoArea
  marketing?: MarketingKind
  limit: number
}

export interface TranscriptRange {
  from?: string
  to?: string
  contains?: string
  maxLines: number
}

export type QueryResult<T> = { ok: true; value: T } | { ok: false; message: string }

const TITLE_MATCH_SCORE = 3
const BODY_MATCH_SCORE = 1

export function videoSummary(video: Video) {
  return {
    folder: video.slug,
    title: video.title,
    channel: video.channel,
    published: video.published ?? null,
    duration: video.duration ?? null,
    area: video.area,
    topics: video.topics,
    marketing: video.marketing,
    marketingReason: video.marketingReason,
    url: video.url ?? null,
    hasTranscript: video.hasTranscript,
    essence: video.essence,
  }
}

function searchTerms(query: string | undefined): string[] {
  return foldForSearch(query ?? '')
    .split(/\s+/)
    .filter((term) => term !== '')
}

function matchScore(video: Video, terms: string[]): number | null {
  const heading = foldForSearch(`${video.title} ${video.channel ?? ''}`)
  const body = foldForSearch([video.essence, video.topics.join(' '), video.note?.plainText ?? ''].join(' '))
  let score = 0
  for (const term of terms) {
    if (heading.includes(term)) score += TITLE_MATCH_SCORE
    else if (body.includes(term)) score += BODY_MATCH_SCORE
    else return null
  }
  return score
}

function matchesChannel(video: Video, channel: string): boolean {
  const wanted = foldForSearch(channel.trim())
  return video.channelSlug === slugify(channel) || foldForSearch(video.channel ?? '').includes(wanted)
}

function matchesFilter(video: Video, filter: VideoFilter): boolean {
  if (filter.area !== undefined && video.area !== filter.area) return false
  if (filter.marketing !== undefined && video.marketing !== filter.marketing) return false
  if (filter.topic !== undefined && !video.topics.includes(slugify(filter.topic))) return false
  return filter.channel === undefined || matchesChannel(video, filter.channel)
}

export function searchVideos(library: Library, filter: VideoFilter) {
  const terms = searchTerms(filter.query)
  const hits: { video: Video; score: number; order: number }[] = []
  library.videos.forEach((video, order) => {
    if (!matchesFilter(video, filter)) return
    const score = matchScore(video, terms)
    if (score !== null) hits.push({ video, score, order })
  })
  hits.sort((first, second) => second.score - first.score || first.order - second.order)
  return { total: hits.length, videos: hits.slice(0, filter.limit).map((hit) => videoSummary(hit.video)) }
}

function countBy<T extends string>(keys: readonly T[], values: readonly (T | null)[]): Record<T, number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>
  for (const value of values) if (value !== null) counts[value] += 1
  return counts
}

function statusCounts(proposals: readonly Proposal[]) {
  return { ...countBy(PROPOSAL_STATUSES, proposals.map((proposal) => proposal.status)), withoutStatus: proposals.filter((proposal) => proposal.status === null).length }
}

export function libraryOverview({ library, projects }: LibrarySnapshot) {
  const videos = library.videos
  return {
    videos: {
      total: videos.length,
      byArea: countBy<VideoArea>(VIDEO_AREAS, videos.map((video) => video.area)),
      byMarketing: {
        ...countBy<MarketingKind>(['da', 'delimicno', 'ne'], videos.map((video) => video.marketing)),
        notRated: videos.filter((video) => video.marketing === null).length,
      },
      newest: videos.slice(0, 5).map((video) => ({ folder: video.slug, title: video.title, published: video.published ?? null })),
    },
    channels: library.channels.map((channel) => ({ name: channel.name, slug: channel.slug, videos: channel.count })),
    topics: library.topics.map((topic) => ({ slug: topic.slug, title: topic.title, videos: topic.videoSlugs.length })),
    projects: projects.map((project) => ({
      key: project.key,
      title: project.title,
      url: project.url,
      processedNotes: project.processedNotes.length,
      proposals: statusCounts(project.proposals),
    })),
  }
}

export function topicSummary(topic: Topic) {
  return { slug: topic.slug, title: topic.title, hasFile: topic.hasFile, insights: topic.insights.length, videos: topic.videoSlugs.length }
}

export function topicDetail(library: Library, topic: Topic) {
  const titleOf = (slug: string) => library.videoBySlug.get(slug)?.title ?? slug
  return {
    slug: topic.slug,
    title: topic.title,
    path: topic.hasFile ? topic.path : null,
    intro: topic.intro,
    insights: topic.insights.map((insight) => ({ id: insight.id, markdown: insight.markdown, sourceFolders: insight.sourceSlugs })),
    videos: topic.videoSlugs.map((slug) => ({ folder: slug, title: titleOf(slug) })),
    related: topic.related.map((related) => ({ slug: related.slug, sharedVideos: related.sharedVideos })),
  }
}

export function proposalSummary(proposal: Proposal) {
  return {
    project: proposal.projectKey,
    id: proposal.id,
    title: proposal.title,
    status: proposal.status,
    benefit: proposal.benefit,
    cost: proposal.cost,
    ticket: proposal.ticket,
  }
}

export function proposalDetail(project: ImprovementProject, proposal: Proposal) {
  return {
    ...proposalSummary(proposal),
    projectTitle: project.title,
    path: project.path,
    statusRaw: proposal.statusRaw,
    decision: proposal.decision,
    benefitReason: proposal.benefitReason,
    currentState: proposal.currentState,
    proposal: proposal.proposal,
    sources: proposal.sources,
    sourceFolders: proposal.videoSlugs,
    risk: proposal.risk,
  }
}

export function listProposals(projects: readonly ImprovementProject[], project?: string, status?: ProposalStatus) {
  const ofProject = projects.filter((candidate) => project === undefined || candidate.key === project).flatMap((candidate) => candidate.proposals)
  if (status !== undefined) return { proposals: ofProject.filter((proposal) => proposal.status === status).map(proposalSummary) }
  const hiddenStatuses = PROPOSAL_STATUSES.filter((candidate) => candidate !== DEFAULT_VIEW_STATUS)
  const hidden = ofProject.filter((proposal) => !isShownByDefault(proposal.status))
  return {
    proposals: ofProject.filter((proposal) => isShownByDefault(proposal.status)).map(proposalSummary),
    hidden: countBy(hiddenStatuses, hidden.map((proposal) => proposal.status)),
  }
}

export function proposalsCiting(projects: readonly ImprovementProject[], folder: string) {
  return projects.flatMap((project) => project.proposals.filter((proposal) => proposal.videoSlugs.includes(folder))).map(proposalSummary)
}

function readBound(label: string, value: string | undefined): QueryResult<number | null> {
  if (value === undefined) return { ok: true, value: null }
  const seconds = parseTimestamp(value)
  return seconds === null ? { ok: false, message: `The time "${label}" is not valid. Use the format mm:ss or h:mm:ss.` } : { ok: true, value: seconds }
}

export function transcriptSlice(transcript: ParsedTranscript, range: TranscriptRange) {
  const from = readBound('from', range.from)
  if (!from.ok) return from
  const to = readBound('to', range.to)
  if (!to.ok) return to
  const needle = foldForSearch(range.contains?.trim() ?? '')
  const matching = transcript.lines.filter(
    (line) =>
      (from.value === null || line.seconds >= from.value) &&
      (to.value === null || line.seconds <= to.value) &&
      (needle === '' || foldForSearch(line.text).includes(needle)),
  )
  const returned = matching.slice(0, range.maxLines)
  const next = matching[range.maxLines]
  return {
    ok: true as const,
    value: {
      url: transcript.url ?? null,
      source: transcript.source ?? null,
      downloaded: transcript.downloaded ?? null,
      note: transcript.note ?? null,
      totalLines: transcript.lines.length,
      matchingLines: matching.length,
      returnedLines: returned.length,
      nextFrom: next === undefined ? null : next.label,
      text: returned.map((line) => `[${line.label}] ${line.text}`).join('\n'),
      untimedText: transcript.lines.length === 0 ? transcript.untimedText.join('\n') : '',
    },
  }
}
