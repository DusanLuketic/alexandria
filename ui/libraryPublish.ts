import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { serverMessagesFor } from './src/i18n/messages/server.ts'
import { DEFAULT_SERVER_LANGUAGE, type UiLanguage } from './src/i18n/serverLanguage.ts'

export const LIBRARY_PATHS = ['INDEX.md', 'videos', 'topics', 'improvements'] as const
export const VIDEO_LIBRARY_PATHS = ['INDEX.md', 'videos', 'topics'] as const

const GIT_TIMEOUT_MS = 2 * 60 * 1000
const PUSH_ATTEMPTS = 3
const PUSH_RETRY_DELAY_MS = 5000
const VIDEO_FOLDER_PATH = /^videos\/([^/]+)\//
const NOTE_FIELD = /^(naslov|kanal|title|channel):\s*(.+)$/
const NOTE_FIELD_KEYS: Readonly<Record<string, 'title' | 'channel'>> = { naslov: 'title', title: 'title', kanal: 'channel', channel: 'channel' }

export interface GitRunner {
  (args: readonly string[]): Promise<string>
}

export interface PublishResult {
  message: string
  warning: string | null
}

export type PublishOutcome =
  | { kind: 'no-changes'; skipped: number }
  | { kind: 'no-upstream'; hash: string; skipped: number }
  | { kind: 'push-failed'; hash: string; skipped: number; error: string }
  | { kind: 'pushed'; hash: string; skipped: number }
  | { kind: 'commit-failed'; error: string }
  | { kind: 'unknown-baseline' }
  | { kind: 'group-failed' }

function firstLine(text: string): string {
  return text.split(/\r?\n/)[0] ?? text
}

export function describePublish(outcome: PublishOutcome, language: UiLanguage = DEFAULT_SERVER_LANGUAGE): PublishResult {
  const messages = serverMessagesFor(language).publish
  const skipped = 'skipped' in outcome && outcome.skipped > 0 ? messages.skipped(outcome.skipped) : ''
  if (outcome.kind === 'no-changes') return { message: `${messages.noChanges}${skipped}`, warning: null }
  if (outcome.kind === 'no-upstream') return { message: `${messages.noUpstream(outcome.hash)}${skipped}`, warning: null }
  if (outcome.kind === 'push-failed') return { message: `${messages.pushFailed(outcome.hash)}${skipped}`, warning: messages.pushFailedWarning(firstLine(outcome.error)) }
  if (outcome.kind === 'pushed') return { message: `${messages.pushed(outcome.hash)}${skipped}`, warning: null }
  if (outcome.kind === 'commit-failed') return { message: messages.notCommitted, warning: messages.commitFailedWarning(firstLine(outcome.error)) }
  if (outcome.kind === 'unknown-baseline') return { message: messages.unknownBaseline, warning: null }
  return { message: messages.notCommitted, warning: messages.groupFailedWarning }
}

export function gitRunner(cwd: string, env: NodeJS.ProcessEnv): GitRunner {
  return (args) =>
    new Promise((resolve, reject) => {
      execFile('git', [...args], { cwd, env, timeout: GIT_TIMEOUT_MS, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) reject(new Error(stderr.trim() || error.message))
        else resolve(stdout)
      })
    })
}

export function parsePorcelainPaths(output: string): string[] {
  const entries = output.split('\0')
  const paths: string[] = []
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index] ?? ''
    if (entry.length < 4) continue
    const status = entry.slice(0, 2)
    paths.push(entry.slice(3))
    if (status.includes('R') || status.includes('C')) index += 1
  }
  return paths
}

export async function changedLibraryPaths(git: GitRunner, libraryPaths: readonly string[] = LIBRARY_PATHS): Promise<Set<string>> {
  const output = await git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--', ...libraryPaths])
  return new Set(parsePorcelainPaths(output))
}

export function pathsChangedDuringJob(before: ReadonlySet<string>, after: ReadonlySet<string>): string[] {
  return [...after].filter((file) => !before.has(file)).sort()
}

export function newVideoFolders(paths: readonly string[]): string[] {
  const folders = new Set<string>()
  for (const file of paths) {
    const match = VIDEO_FOLDER_PATH.exec(file)
    if (match?.[1] !== undefined && !match[1].startsWith('_')) folders.add(match[1])
  }
  return [...folders].sort()
}

async function videoTitle(dataRoot: string, folder: string): Promise<string | null> {
  const note = await readFile(path.join(dataRoot, 'videos', folder, 'note.md'), 'utf8').catch(() => null)
  if (note === null) return null
  const fields = new Map<'title' | 'channel', string>()
  for (const line of note.split(/\r?\n/).slice(1)) {
    if (line.trim() === '---') break
    const match = NOTE_FIELD.exec(line)
    const key = match?.[1] === undefined ? undefined : NOTE_FIELD_KEYS[match[1]]
    if (key !== undefined && match?.[2] !== undefined && !fields.has(key)) fields.set(key, match[2].trim())
  }
  const title = fields.get('title')
  if (title === undefined) return null
  const channel = fields.get('channel')
  return channel === undefined ? title : `${channel}: ${title}`
}

export async function videoCommitMessage(dataRoot: string, paths: readonly string[]): Promise<string> {
  const folders = newVideoFolders(paths)
  const [folder] = folders
  if (folder === undefined) return 'Update the library after an agent job'
  if (folders.length === 1) {
    const title = await videoTitle(dataRoot, folder)
    return title === null ? `Add the video ${folder}` : `Add the video "${title}"\n\nFolder: videos/${folder}`
  }
  const lines = await Promise.all(
    folders.map(async (name) => {
      const title = await videoTitle(dataRoot, name)
      return title === null ? `- videos/${name}` : `- "${title}" (videos/${name})`
    }),
  )
  return `Add ${folders.length} videos\n\n${lines.join('\n')}`
}

export async function isOwnRepository(git: GitRunner, folder: string): Promise<boolean> {
  const topLevel = await git(['rev-parse', '--show-toplevel']).catch(() => null)
  if (topLevel === null) return false
  return path.relative(path.resolve(topLevel.trim()), path.resolve(folder)) === ''
}

export async function hasUpstream(git: GitRunner): Promise<boolean> {
  return git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']).then(
    () => true,
    () => false,
  )
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function pushWithRetry(git: GitRunner, delayMs: number): Promise<string | null> {
  let lastError = ''
  for (let attempt = 1; attempt <= PUSH_ATTEMPTS; attempt += 1) {
    try {
      await git(['push'])
      return null
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      if (attempt < PUSH_ATTEMPTS) await sleep(delayMs * attempt)
    }
  }
  return lastError
}

export async function publishJobChanges(
  git: GitRunner,
  before: ReadonlySet<string>,
  commitMessage: (paths: readonly string[]) => Promise<string>,
  { pushRetryDelayMs = PUSH_RETRY_DELAY_MS, libraryPaths = LIBRARY_PATHS }: { pushRetryDelayMs?: number; libraryPaths?: readonly string[] } = {},
): Promise<PublishOutcome> {
  const paths = pathsChangedDuringJob(before, await changedLibraryPaths(git, libraryPaths))
  const skipped = before.size
  if (paths.length === 0) return { kind: 'no-changes', skipped }
  await git(['add', '--all', '--', ...paths])
  await git(['commit', '--quiet', '-m', await commitMessage(paths), '--', ...paths])
  const hash = (await git(['rev-parse', '--short', 'HEAD'])).trim()
  if (!(await hasUpstream(git))) return { kind: 'no-upstream', hash, skipped }
  const pushError = await pushWithRetry(git, pushRetryDelayMs)
  if (pushError !== null) return { kind: 'push-failed', hash, skipped, error: pushError }
  return { kind: 'pushed', hash, skipped }
}
