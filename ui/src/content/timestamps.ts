const TIMESTAMP_PATTERN = /^\[?\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s*\]?$/

export function parseTimestamp(value: string): number | null {
  const match = TIMESTAMP_PATTERN.exec(value.trim())
  if (!match) return null
  const [, hours, minutes, seconds] = match
  const total = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds)
  return Number.isFinite(total) ? total : null
}

export function isTimestampCode(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.startsWith('[') && trimmed.endsWith(']') && parseTimestamp(trimmed) !== null
}

export function formatTimestamp(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const seconds = safeSeconds % 60
  const paddedSeconds = String(seconds).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSeconds}`
  return `${String(minutes).padStart(2, '0')}:${paddedSeconds}`
}

export function formatDuration(value: string | undefined): string | null {
  if (!value) return null
  const totalSeconds = parseTimestamp(value)
  if (totalSeconds === null) return value
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.round((totalSeconds % 3600) / 60)
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`
  return `${Math.max(1, minutes)} min`
}

export function youtubeLinkAt(url: string | undefined, seconds?: number): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (seconds !== undefined) parsed.searchParams.set('t', `${Math.floor(seconds)}s`)
    return parsed.toString()
  } catch {
    return null
  }
}
