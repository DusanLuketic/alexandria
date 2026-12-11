import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'

const MAX_DETAIL = 160
const MAX_DENIALS = 5

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function shorten(text: string): string {
  const single = text.replace(/\s+/g, ' ').trim()
  return single.length > MAX_DETAIL ? `${single.slice(0, MAX_DETAIL - 1)}…` : single
}

function toolDetail(input: unknown): string {
  if (!isRecord(input)) return ''
  for (const key of ['file_path', 'path', 'command', 'pattern', 'url', 'skill', 'description', 'query']) {
    const value = input[key]
    if (typeof value === 'string' && value !== '') return shorten(value)
  }
  return ''
}

function textLines(text: string): string[] {
  return text.split(/\r?\n/).filter((line) => line.trim() !== '')
}

function parseLine(line: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(line)
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

interface AssistantOutput {
  lines: string[]
  text: string[]
}

function assistantOutput(message: unknown): AssistantOutput {
  const output: AssistantOutput = { lines: [], text: [] }
  if (!isRecord(message) || !Array.isArray(message.content)) return output
  for (const block of message.content) {
    if (!isRecord(block)) continue
    if (block.type === 'text' && typeof block.text === 'string') {
      const lines = textLines(block.text)
      output.lines.push(...lines)
      output.text.push(...lines)
    }
    if (block.type === 'tool_use' && typeof block.name === 'string') {
      const detail = toolDetail(block.input)
      output.lines.push(detail ? `→ ${block.name}: ${detail}` : `→ ${block.name}`)
    }
  }
  return output
}

function safeName(text: string): string {
  return text.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60)
}

function denialName(denial: unknown): string {
  if (!isRecord(denial) || typeof denial.tool_name !== 'string') return ''
  const tool = safeName(denial.tool_name)
  if (tool === '') return ''
  const skill = denial.tool_name === 'Skill' && isRecord(denial.tool_input) ? denial.tool_input.skill : undefined
  const skillName = typeof skill === 'string' ? safeName(skill) : ''
  return skillName === '' ? tool : `${tool} ${skillName}`
}

function denialMessageFor(event: Record<string, unknown>, language: UiLanguage): string | null {
  if (!Array.isArray(event.permission_denials) || event.permission_denials.length === 0) return null
  const messages = serverMessagesFor(language).stream
  const names = event.permission_denials.map(denialName).filter((name) => name !== '')
  const shown = [...new Set(names)].slice(0, MAX_DENIALS)
  const rest = event.permission_denials.length - shown.length
  if (shown.length === 0) return messages.denied(messages.unknownTool)
  return rest > 0 ? messages.deniedWithMore(shown.join(', '), rest) : messages.denied(shown.join(', '))
}

function sameLines(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((line, index) => line === second[index])
}

export function createClaudeStreamFormatter(language: UiLanguage = DEFAULT_SERVER_LANGUAGE): (line: string) => string[] {
  const messages = serverMessagesFor(language).stream
  let lastAssistantText: string[] = []
  return (line) => {
    if (line.trim() === '') return []
    const event = parseLine(line)
    if (event === null) return [line]
    if (event.type === 'system' && event.subtype === 'init') {
      return [typeof event.model === 'string' ? messages.sessionStartedWithModel(event.model) : messages.sessionStarted]
    }
    if (event.type === 'assistant') {
      const output = assistantOutput(event.message)
      if (output.text.length > 0) lastAssistantText = output.text
      return output.lines
    }
    if (event.type === 'result') {
      const header = event.is_error === true ? messages.finishedWithError : messages.finished
      const result = typeof event.result === 'string' ? textLines(event.result) : []
      const lines = sameLines(result, lastAssistantText) ? [header] : [header, ...result]
      const denial = denialMessageFor(event, language)
      return denial === null ? lines : [...lines, denial]
    }
    return []
  }
}

export function isClaudeFailureLine(line: string): boolean {
  const event = parseLine(line)
  return event !== null && event.type === 'result' && event.is_error === true
}

export function claudeWarning(line: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): string | null {
  const event = parseLine(line)
  return event !== null && event.type === 'result' ? denialMessageFor(event, language) : null
}

export function claudeFailureReason(line: string, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): string | null {
  const event = parseLine(line)
  return event !== null && event.type === 'result' ? denialMessageFor(event, language) : null
}
