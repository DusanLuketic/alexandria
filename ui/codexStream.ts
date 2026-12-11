import { serverMessagesFor } from './src/i18n/messages/server.ts'
import type { UiLanguage } from './src/i18n/serverLanguage.ts'

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function parseEvent(line: string): Record<string, unknown> | undefined {
  try {
    return asRecord(JSON.parse(line))
  } catch {
    return undefined
  }
}

export function isCodexFailureLine(line: string): boolean {
  return parseEvent(line)?.type === 'turn.failed'
}

export function codexFailureReason(line: string): string | null {
  const event = parseEvent(line)
  return event?.type === 'turn.failed' ? errorMessage(asRecord(event.error)?.message) : null
}

export function createCodexStreamFormatter(language: UiLanguage): (line: string) => string[] {
  const messages = serverMessagesFor(language).stream
  return (line) => {
    const event = parseEvent(line)
    if (event === undefined) return line.trim() === '' ? [] : [line]
    if (event.type === 'thread.started') return [messages.sessionStarted]
    if (event.type === 'turn.completed') return [messages.finished]
    if (event.type === 'turn.failed') return [messages.finishedWithError, ...messageLines(errorMessage(asRecord(event.error)?.message))]
    if (event.type === 'error') return messageLines(errorMessage(event.message))
    if (event.type !== 'item.completed') return []
    const item = asRecord(event.item)
    return item?.type === 'agent_message' ? messageLines(item.text) : []
  }
}

function errorMessage(message: unknown): string | null {
  if (typeof message !== 'string' || message.trim() === '') return null
  const nested = message.startsWith('{') ? asRecord(parseEvent(message)?.error)?.message : undefined
  return typeof nested === 'string' && nested.trim() !== '' ? nested : message
}

function messageLines(message: unknown): string[] {
  return typeof message === 'string' ? message.split(/\r?\n/).filter((line) => line.trim() !== '') : []
}
