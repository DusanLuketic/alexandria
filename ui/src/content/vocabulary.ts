import { foldForSearch } from './text.ts'

export const NOTE_LANGUAGES = ['sr', 'en'] as const

export type NoteLanguage = (typeof NOTE_LANGUAGES)[number]

export const DEFAULT_NOTE_LANGUAGE: NoteLanguage = 'sr'

export type Spelling = Readonly<Record<NoteLanguage, string>>

export function isNoteLanguage(value: unknown): value is NoteLanguage {
  return typeof value === 'string' && (NOTE_LANGUAGES as readonly string[]).includes(value)
}

export const FRONTMATTER_KEYS = {
  title: ['naslov', 'title'],
  channel: ['kanal', 'channel'],
  url: ['url'],
  published: ['objavljeno', 'published'],
  processed: ['obradjeno', 'obrađeno', 'processed'],
  duration: ['trajanje', 'duration'],
  area: ['oblast', 'area'],
  topics: ['teme', 'topics'],
  marketing: ['marketing'],
  marketingReason: ['marketing_razlog', 'marketing_reason'],
} as const satisfies Record<string, readonly string[]>

export type FrontmatterField = keyof typeof FRONTMATTER_KEYS

export const AREA_SPELLINGS = {
  ai: { sr: 'ai', en: 'ai' },
  finansije: { sr: 'finansije', en: 'finance' },
  ostalo: { sr: 'ostalo', en: 'other' },
} as const satisfies Record<string, Spelling>

export const MARKETING_SPELLINGS = {
  da: { sr: 'da', en: 'yes' },
  delimicno: { sr: 'delimicno', en: 'partial' },
  ne: { sr: 'ne', en: 'no' },
} as const satisfies Record<string, Spelling>

export const NOTE_SECTION_KEYWORDS = {
  essence: ['sustina', 'essence'],
  insights: ['kljucna saznanja', 'key insights'],
  tools: ['alati', 'tools'],
  apply: ['primeni', 'apply'],
  evaluation: ['nasa ocena', 'our assessment'],
  questions: ['otvorena pitanja', 'open questions'],
} as const satisfies Record<string, readonly string[]>

export const PROPOSAL_FIELD_SPELLINGS = {
  status: { sr: 'Status', en: 'Status' },
  ticket: { sr: 'Tiket', en: 'Ticket' },
  decision: { sr: 'Odluka', en: 'Decision' },
  benefit: { sr: 'Korist', en: 'Benefit' },
  cost: { sr: 'Cena', en: 'Cost' },
  currentState: { sr: 'Stanje sada', en: 'Current state' },
  proposal: { sr: 'Predlog', en: 'Proposal' },
  sources: { sr: 'Izvori', en: 'Sources' },
  risk: { sr: 'Rizik', en: 'Risk' },
} as const satisfies Record<string, Spelling>

export const PROPOSAL_STATUS_SPELLINGS = {
  predlog: { sr: 'predlog', en: 'proposed' },
  odobreno: { sr: 'odobreno', en: 'approved' },
  odbijeno: { sr: 'odbijeno', en: 'rejected' },
  urađeno: { sr: 'urađeno', en: 'done' },
} as const satisfies Record<string, Spelling>

export const BENEFIT_SPELLINGS = {
  visoka: { sr: 'visoka', en: 'high' },
  srednja: { sr: 'srednja', en: 'medium' },
  niska: { sr: 'niska', en: 'low' },
} as const satisfies Record<string, Spelling>

export const PROPOSAL_FILE_SECTIONS = {
  processed: { sr: 'Obrađene beleške', en: 'Processed notes' },
  proposals: { sr: 'Predlozi', en: 'Proposals' },
} as const satisfies Record<string, Spelling>

export const NO_PROPOSALS_LINE: Spelling = { sr: 'Još nema predloga.', en: 'No proposals yet.' }

export const TRANSCRIPT_META_KEYS = {
  url: ['url'],
  source: ['izvor', 'source'],
  downloaded: ['datum', 'downloaded', 'date'],
  note: ['napomena', 'note'],
} as const satisfies Record<string, readonly string[]>

export function spellingsOf(spelling: Spelling): string[] {
  return NOTE_LANGUAGES.map((language) => spelling[language])
}

export function matchesAny(text: string, candidates: readonly string[]): boolean {
  const folded = foldForSearch(text.trim())
  return candidates.some((candidate) => foldForSearch(candidate) === folded)
}

export function findBySpelling<K extends string>(table: Readonly<Record<K, Spelling>>, text: string): K | null {
  const folded = foldForSearch(text.trim())
  for (const key of Object.keys(table) as K[]) {
    if (spellingsOf(table[key]).some((spelling) => foldForSearch(spelling) === folded)) return key
  }
  return null
}

export function languageOfSpelling<K extends string>(table: Readonly<Record<K, Spelling>>, text: string): NoteLanguage | null {
  const folded = foldForSearch(text.trim())
  for (const key of Object.keys(table) as K[]) {
    for (const language of NOTE_LANGUAGES) {
      if (foldForSearch(table[key][language]) === folded) return language
    }
  }
  return null
}
