import { parseFrontmatter, readList, readString } from './frontmatter'
import { firstSentences, foldForSearch, slugify, stripMarkdown } from './text'
import { parseTimestamp } from './timestamps'
import { VIDEO_AREAS, type VideoArea } from './videoAreas'
import { AREA_SPELLINGS, FRONTMATTER_KEYS, MARKETING_SPELLINGS, NOTE_SECTION_KEYWORDS, findBySpelling, type FrontmatterField } from './vocabulary'

export type SectionKind = 'intro' | 'essence' | 'insights' | 'tools' | 'apply' | 'evaluation' | 'questions' | 'other'

export interface NoteHeading {
  level: 2 | 3
  text: string
  id: string
}

export interface NoteSection {
  id: string
  title: string | null
  kind: SectionKind
  markdown: string
  subheadings: NoteHeading[]
}

export interface NoteBullet {
  text: string
  sectionTitle: string | null
  seconds: number | null
}

export interface ParsedNote {
  title?: string
  channel?: string
  url?: string
  published?: string
  processed?: string
  duration?: string
  area: VideoArea
  topics: string[]
  marketing: MarketingKind | null
  marketingReason: string
  heading?: string
  sections: NoteSection[]
  headings: NoteHeading[]
  headingIds: Map<string, string>
  essence: string
  bullets: NoteBullet[]
  plainText: string
}

export type MarketingKind = 'da' | 'delimicno' | 'ne'

export { VIDEO_AREAS, type VideoArea }

export const DEFAULT_VIDEO_AREA: VideoArea = 'ai'

export function readArea(value: string | null | undefined): VideoArea {
  return (value ? findBySpelling(AREA_SPELLINGS, value) : null) ?? DEFAULT_VIDEO_AREA
}

function readMarketing(value: string | undefined): MarketingKind | null {
  return value ? findBySpelling(MARKETING_SPELLINGS, value) : null
}

function classifySection(title: string | null): SectionKind {
  if (title === null) return 'intro'
  const folded = foldForSearch(title)
  for (const [kind, keywords] of Object.entries(NOTE_SECTION_KEYWORDS) as [Exclude<SectionKind, 'intro' | 'other'>, readonly string[]][]) {
    if (keywords.some((keyword) => folded.includes(keyword))) return kind
  }
  return 'other'
}

function readField(data: Parameters<typeof readString>[0], field: FrontmatterField): string | undefined {
  for (const key of FRONTMATTER_KEYS[field]) {
    const value = readString(data, key)
    if (value !== undefined) return value
  }
  return undefined
}

function readListField(data: Parameters<typeof readList>[0], field: FrontmatterField): string[] {
  for (const key of FRONTMATTER_KEYS[field]) {
    const value = readList(data, key)
    if (value.length > 0) return value
  }
  return []
}

function headingTextOf(raw: string): string {
  return stripMarkdown(raw.replace(/\s+#+\s*$/, ''))
}

function uniqueId(base: string, used: Set<string>): string {
  const root = base || 'odeljak'
  let candidate = root
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${root}-${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

function collectBullets(sections: NoteSection[]): NoteBullet[] {
  const bullets: NoteBullet[] = []
  for (const section of sections) {
    let current: string[] | null = null
    const flush = () => {
      if (!current) return
      const raw = current.join(' ')
      const timestampMatch = /`(\[[0-9:]+\])`/.exec(raw)
      const text = stripMarkdown(raw)
      if (text) {
        bullets.push({
          text,
          sectionTitle: section.title,
          seconds: timestampMatch?.[1] ? parseTimestamp(timestampMatch[1]) : null,
        })
      }
      current = null
    }
    for (const line of section.markdown.split('\n')) {
      const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
      if (bullet) {
        flush()
        current = [bullet[1] ?? '']
      } else if (current && line.trim() !== '' && /^\s+/.test(line)) {
        current.push(line.trim())
      } else if (line.trim() === '' || line.startsWith('#')) {
        flush()
      } else if (current) {
        flush()
      }
    }
    flush()
  }
  return bullets
}

export function parseNote(source: string): ParsedNote {
  const { data, body } = parseFrontmatter(source)
  const lines = body.split('\n')
  const usedIds = new Set<string>()
  const headingIds = new Map<string, string>()
  const sections: NoteSection[] = []
  const headings: NoteHeading[] = []
  let heading: string | undefined
  let fenced = false
  let current: { title: string | null; lines: string[]; subheadings: NoteHeading[] } = {
    title: null,
    lines: [],
    subheadings: [],
  }

  const pushSection = () => {
    const markdown = current.lines.join('\n').trim()
    if (current.title === null && markdown === '') return
    const kind = classifySection(current.title)
    const id = current.title === null ? 'uvod' : (headingIds.get(current.title) ?? uniqueId(slugify(current.title), usedIds))
    sections.push({ id, title: current.title, kind, markdown, subheadings: current.subheadings })
  }

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (!fenced) {
      const h1 = /^#\s+(.+)$/.exec(line)
      if (h1 && heading === undefined && sections.length === 0 && current.title === null) {
        heading = headingTextOf(h1[1] ?? '')
        continue
      }
      const h2 = /^##\s+(.+)$/.exec(line)
      if (h2) {
        pushSection()
        const text = headingTextOf(h2[1] ?? '')
        const id = uniqueId(slugify(text), usedIds)
        headingIds.set(text, id)
        headings.push({ level: 2, text, id })
        current = { title: text, lines: [], subheadings: [] }
        continue
      }
      const h3 = /^###\s+(.+)$/.exec(line)
      if (h3) {
        const text = headingTextOf(h3[1] ?? '')
        const id = headingIds.get(text) ?? uniqueId(slugify(text), usedIds)
        headingIds.set(text, id)
        const subheading: NoteHeading = { level: 3, text, id }
        headings.push(subheading)
        current.subheadings.push(subheading)
      }
    }
    current.lines.push(line)
  }
  pushSection()

  const essenceSection = sections.find((section) => section.kind === 'essence')
  const essence = essenceSection ? firstSentences(stripMarkdown(essenceSection.markdown), 2) : ''

  return {
    title: readField(data, 'title'),
    channel: readField(data, 'channel'),
    url: readField(data, 'url'),
    published: readField(data, 'published'),
    processed: readField(data, 'processed'),
    duration: readField(data, 'duration'),
    area: readArea(readField(data, 'area')),
    topics: readListField(data, 'topics').map((topic) => slugify(topic)).filter(Boolean),
    marketing: readMarketing(readField(data, 'marketing')),
    marketingReason: readField(data, 'marketingReason') ?? '',
    heading,
    sections,
    headings,
    headingIds,
    essence,
    bullets: collectBullets(sections),
    plainText: stripMarkdown(body),
  }
}
