export type FrontmatterValue = string | string[]

export interface FrontmatterResult {
  data: Record<string, FrontmatterValue>
  body: string
}

const FENCE = /^---[ \t]*$/
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff)

export function stripByteOrderMark(source: string): string {
  return source.startsWith(BYTE_ORDER_MARK) ? source.slice(1) : source
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length >= 2) {
    const first = trimmed[0]
    const last = trimmed[trimmed.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'")
    }
  }
  return trimmed
}

function parseInlineList(value: string): string[] {
  const inner = value.trim().replace(/^\[/, '').replace(/\]$/, '')
  return inner
    .split(',')
    .map((item) => unquote(item))
    .filter((item) => item.length > 0)
}

export function parseFrontmatter(source: string): FrontmatterResult {
  const normalized = stripByteOrderMark(source).replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  if (!FENCE.test(lines[0] ?? '')) return { data: {}, body: normalized }

  const closingIndex = lines.findIndex((line, index) => index > 0 && FENCE.test(line))
  if (closingIndex === -1) return { data: {}, body: normalized }

  const data: Record<string, FrontmatterValue> = {}
  let pendingListKey: string | null = null

  for (const line of lines.slice(1, closingIndex)) {
    const listItem = /^\s+-\s*(.*)$/.exec(line) ?? /^-\s+(.*)$/.exec(line)
    if (listItem && pendingListKey) {
      const current = data[pendingListKey]
      const items = Array.isArray(current) ? current : []
      const item = unquote(listItem[1] ?? '')
      if (item) items.push(item)
      data[pendingListKey] = items
      continue
    }

    const pair = /^([A-Za-z0-9_\-ČĆŽŠĐčćžšđ]+)\s*:\s*(.*)$/.exec(line)
    if (!pair) continue
    const key = (pair[1] ?? '').toLowerCase()
    const rawValue = (pair[2] ?? '').trim()

    if (rawValue === '') {
      data[key] = []
      pendingListKey = key
      continue
    }

    pendingListKey = null
    data[key] = rawValue.startsWith('[') ? parseInlineList(rawValue) : unquote(rawValue)
  }

  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value) && value.length === 0) data[key] = ''
  }

  return { data, body: lines.slice(closingIndex + 1).join('\n') }
}

export function readString(data: Record<string, FrontmatterValue>, key: string): string | undefined {
  const value = data[key]
  if (value === undefined) return undefined
  const text = Array.isArray(value) ? value.join(', ') : value
  return text.trim() === '' ? undefined : text.trim()
}

export function readList(data: Record<string, FrontmatterValue>, key: string): string[] {
  const value = data[key]
  if (value === undefined) return []
  if (Array.isArray(value)) return value
  return value
    .split(',')
    .map((item) => unquote(item))
    .filter((item) => item.length > 0)
}
