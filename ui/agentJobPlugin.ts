import { randomUUID } from 'node:crypto'
import { accessSync, constants, statSync } from 'node:fs'
import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defaultLogPath, runProcess, type RunHandle, type RunResult } from './agentRunner.ts'
import { claudeFailureReason, claudeWarning, createClaudeStreamFormatter, isClaudeFailureLine } from './claudeStream.ts'
import { codexFailureReason, createCodexStreamFormatter, isCodexFailureLine } from './codexStream.ts'
import {
  changedLibraryPaths,
  describePublish,
  isOwnRepository,
  publishJobChanges,
  videoCommitMessage,
  type GitRunner,
  type PublishOutcome,
} from './libraryPublish.ts'
import { readLibrarySettings, saveLibraryVideoSettings } from './librarySettingsFile.ts'
import { describeCommit, describeSync, type LibraryGit } from './librarySync.ts'
import { RequestError, assertJsonRequest, assertTrustedRequest, readJsonBody, requestLanguage, sendError, sendJson } from './localEndpoint.ts'
import { AGENT_JOB_BASE, AGENT_JOB_ROUTES } from './src/content/agentJobApi.ts'
import { DATA_DIR_ENV, isInsideFolder } from './dataRoot.ts'
import { readProjectsConfig } from './projectConfigFile.ts'
import { parseFrontmatter } from './src/content/frontmatter.ts'
import { SETTINGS_FILE, type LibrarySettings } from './src/content/librarySettings.ts'
import { PROJECTS_FILE } from './src/content/projectConfig.ts'
import type { NoteLanguage } from './src/content/vocabulary.ts'
import { parseVideoSettings } from './src/content/videoSettings.ts'
import { serverMessagesFor, type ServerMessages } from './src/i18n/messages/server.ts'
import type { UiLanguage } from './src/i18n/serverLanguage.ts'
import {
  isActiveStatus,
  isProjectKeyFormat,
  jobLabel,
  orderText,
  parseJobRequest,
  parseYoutubeUrl,
  VIDEO_AGENTS,
  type AgentJob,
  type AgentJobRequest,
  type VideoAgent,
} from './src/content/agentJobs.ts'
import { assertProposalNeedsTicket, configuredProject, projectFolder } from './ticketJob.ts'
import { readVideoFolders } from './videoFiles.ts'
import { currentWindowsPath, pathVariableValue, withPath } from './windowsPath.ts'

export const JOB_TIME_LIMIT_MS = 45 * 60 * 1000
export const TAIL_LINES = 200
export const MAX_RUNNING_JOBS = 3
export const LIBRARY_SYNC_INTERVAL_MS = 2 * 60 * 1000
const KEPT_FINISHED_JOBS = 10

type PermissionMode = 'acceptEdits' | 'auto'

interface JobModel {
  model: string
  effort?: string
}

const JOB_MODELS: Readonly<Record<AgentJobRequest['kind'], JobModel>> = Object.freeze({
  video: Object.freeze({ model: 'sonnet' }),
  proposals: Object.freeze({ model: 'opus', effort: 'high' }),
  'remove-video': Object.freeze({ model: 'sonnet' }),
  ticket: Object.freeze({ model: 'opus' }),
})

const JOB_PERMISSION_MODES: Readonly<Record<AgentJobRequest['kind'], PermissionMode>> = Object.freeze({
  video: 'acceptEdits',
  proposals: 'acceptEdits',
  'remove-video': 'acceptEdits',
  ticket: 'auto',
})

const BASE_CLAUDE_ARGS = [
  '--print',
  '--permission-prompts',
  'none',
  '--output-format',
  'stream-json',
  '--verbose',
] as const

const DISALLOWED_TOOL = 'PowerShell'

const JOB_SKILLS: Readonly<Record<AgentJobRequest['kind'], readonly string[]>> = Object.freeze({
  video: Object.freeze(['watch']),
  proposals: Object.freeze(['extract-improvements']),
  'remove-video': Object.freeze([]),
  ticket: Object.freeze(['extract-improvements']),
})

function modelArgs({ model, effort }: JobModel): readonly string[] {
  return ['--model', model, ...(effort === undefined ? [] : ['--effort', effort])]
}

function claudeArgsFor(kind: AgentJobRequest['kind'], model = JOB_MODELS[kind].model): readonly string[] {
  const skills = JOB_SKILLS[kind]
  return Object.freeze([
    ...BASE_CLAUDE_ARGS,
    '--permission-mode',
    JOB_PERMISSION_MODES[kind],
    ...(model === '' ? [] : modelArgs({ ...JOB_MODELS[kind], model })),
    ...(skills.length > 0 ? ['--allowedTools', ...skills.map((skill) => `Skill(${skill})`)] : []),
    '--disallowedTools',
    DISALLOWED_TOOL,
  ])
}

export const CLAUDE_ARGS: Readonly<Record<AgentJobRequest['kind'], readonly string[]>> = Object.freeze({
  video: claudeArgsFor('video'),
  proposals: claudeArgsFor('proposals'),
  'remove-video': claudeArgsFor('remove-video'),
  ticket: claudeArgsFor('ticket'),
})

const CODEX_VIDEO_ARGS = [
  '--ask-for-approval', 'never',
  '-c', 'sandbox_workspace_write.network_access=true',
  'exec', '--sandbox', 'workspace-write', '--json',
] as const
const CODEX_MODEL_ENV = 'ALEXANDRIA_CODEX_MODEL'

const PARENT_SESSION_ENV = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT']

interface AgentCommand {
  command: string
  args: readonly string[]
}

function isExecutableFile(candidate: string): boolean {
  try {
    if (!statSync(candidate).isFile()) return false
    if (process.platform !== 'win32') accessSync(candidate, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function resolveAgentCommand(agent: VideoAgent, searchPath: string): AgentCommand | null {
  const windows = process.platform === 'win32'
  const name = windows ? `${agent}.exe` : agent
  for (const folder of searchPath.split(path.delimiter)) {
    if (folder.trim() === '' || !path.isAbsolute(folder)) continue
    const candidate = path.join(folder, name)
    if (isExecutableFile(candidate)) return { command: candidate, args: [] }
    if (!windows || agent !== 'codex' || !isExecutableFile(path.join(folder, 'codex.cmd'))) continue
    const nodeModules = path.basename(folder).toLowerCase() === '.bin' ? path.dirname(folder) : path.join(folder, 'node_modules')
    const entry = path.join(nodeModules, '@openai', 'codex', 'bin', 'codex.js')
    if (isExecutableFile(entry)) return { command: process.execPath, args: [entry] }
  }
  return null
}

export async function childEnvironment(): Promise<NodeJS.ProcessEnv> {
  let env: NodeJS.ProcessEnv = { ...process.env }
  for (const name of PARENT_SESSION_ENV) delete env[name]
  if (process.platform === 'win32') env = withPath(env, await currentWindowsPath(process.env))
  return env
}

async function isInside(folder: string, target: string): Promise<boolean> {
  const realFolder = await realpath(folder)
  const realTarget = await realpath(target).catch(() => null)
  if (realTarget === null) return false
  const relative = path.relative(realFolder, realTarget)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative) && !relative.includes(path.sep)
}

async function allowedProjectKeys(dataRoot: string): Promise<Set<string>> {
  const { config } = await readProjectsConfig(dataRoot)
  const keys = new Set<string>(config.projects.map((project) => project.key))
  const entries = await readdir(path.join(dataRoot, 'improvements'), { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    const key = entry.name.slice(0, -3)
    if (isProjectKeyFormat(key)) keys.add(key)
  }
  return keys
}

async function assertVideoFolder(dataRoot: string, name: string, messages: ServerMessages) {
  const folder = path.join(dataRoot, 'videos')
  const target = path.resolve(folder, name)
  const info = await stat(target).catch(() => null)
  if (path.dirname(target) !== folder || !info?.isDirectory() || !(await isInside(folder, target))) {
    throw new RequestError(404, messages.jobs.videoFolderMissing)
  }
}

async function verifyOnDisk(dataRoot: string, request: AgentJobRequest, language: UiLanguage) {
  const messages = serverMessagesFor(language)
  if (request.kind === 'video') return
  if (request.kind === 'remove-video') {
    await assertVideoFolder(dataRoot, request.folder, messages)
    return
  }
  if (request.kind === 'ticket') {
    await assertProposalNeedsTicket(dataRoot, request.project, request.proposalId, language)
    return
  }
  const allowed = await allowedProjectKeys(dataRoot)
  const unknown = request.projects.find((key) => !allowed.has(key))
  if (unknown !== undefined) throw new RequestError(400, messages.projects.unknown(unknown))
  const { source } = request
  if (source.type === 'video') await assertVideoFolder(dataRoot, source.folder, messages)
  if (source.type === 'topic') {
    const folder = path.join(dataRoot, 'topics')
    const target = path.resolve(folder, `${source.topic}.md`)
    const info = await stat(target).catch(() => null)
    if (path.dirname(target) !== folder || !info?.isFile() || !(await isInside(folder, target))) {
      throw new RequestError(404, messages.jobs.topicMissing)
    }
  }
}

async function hasCompletedVideo(dataRoot: string, url: string): Promise<boolean> {
  const [{ notes, transcriptPaths }, index] = await Promise.all([
    readVideoFolders(dataRoot),
    readFile(path.join(dataRoot, 'INDEX.md'), 'utf8').catch(() => ''),
  ])
  for (const [notePath, note] of notes) {
    const source = parseYoutubeUrl(parseFrontmatter(note).data.url)
    if (!source.ok || source.value.url !== url || !index.includes(notePath)) continue
    if (transcriptPaths.has(notePath.replace(/note\.md$/, 'transcript.md'))) return true
  }
  return false
}

function doneMessage(warning: string | null | undefined, messages: ServerMessages): string {
  return warning === null || warning === undefined ? messages.jobs.done : messages.jobs.doneWithDenials
}

function endMessage(result: RunResult, messages: ServerMessages): string {
  if (result.outcome === 'done') return doneMessage(result.warning, messages)
  if (result.outcome === 'cancelled') return messages.jobs.cancelled
  if (result.outcome === 'timeout') return messages.jobs.timedOut(JOB_TIME_LIMIT_MS / 60000)
  if (result.reason !== undefined) return result.reason
  return result.exitCode === null ? messages.jobs.notStarted : messages.jobs.failed(result.exitCode)
}

export async function jobCommitMessage(dataRoot: string, requests: readonly AgentJobRequest[], paths: readonly string[]): Promise<string> {
  if (requests.every((request) => request.kind === 'video')) return videoCommitMessage(dataRoot, paths)
  const labels = requests.map((request) => jobLabel(request))
  if (labels.length === 1) return `Update the library: ${labels[0]}`
  return `Update the library after ${labels.length} agent jobs\n\n${labels.map((label) => `- ${label}`).join('\n')}`
}

async function publishLibraryChanges(git: GitRunner, before: ReadonlySet<string>, dataRoot: string, requests: readonly AgentJobRequest[]): Promise<PublishOutcome> {
  try {
    return await publishJobChanges(git, before, (paths) => jobCommitMessage(dataRoot, requests, paths))
  } catch (error) {
    return { kind: 'commit-failed', error: error instanceof Error ? error.message : String(error) }
  }
}

interface JobEntry {
  job: AgentJob
  language: UiLanguage
  request: AgentJobRequest
  handle: RunHandle | null
  outcome: RunResult['outcome'] | null
}

interface PublishGroup {
  before: ReadonlySet<string> | null
  entries: JobEntry[]
}

function runningConflict(request: AgentJobRequest, running: readonly JobEntry[], messages: ServerMessages['jobs']): string | null {
  if (running.length >= MAX_RUNNING_JOBS) return messages.tooMany(MAX_RUNNING_JOBS)
  if (request.kind === 'remove-video' && running.length > 0) return messages.removeNeedsIdle
  if (running.some((entry) => entry.request.kind === 'remove-video')) return messages.removeRunning
  if (request.kind === 'video' && running.some((entry) => entry.request.kind === 'video' && entry.request.url === request.url)) {
    return messages.videoRunning
  }
  if (request.kind === 'ticket') {
    const sameProposal = running.some(
      (entry) => entry.request.kind === 'ticket' && entry.request.project === request.project && entry.request.proposalId === request.proposalId,
    )
    if (sameProposal) return messages.ticketRunning
  }
  if (request.kind === 'proposals') {
    for (const entry of running) {
      if (entry.request.kind !== 'proposals') continue
      const shared = entry.request.projects.find((key) => request.projects.includes(key))
      if (shared !== undefined) return messages.proposalsRunning(shared)
    }
  }
  return null
}

function parseJobId(body: unknown, messages: ServerMessages): string {
  const id = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).id : undefined
  if (typeof id !== 'string' || id === '') throw new RequestError(400, messages.jobs.missingJobId)
  return id
}

export interface LibraryRoots {
  repoRoot: string
  dataRoot: string
}

interface JobLaunch {
  cwd: string
  args: readonly string[]
  context: string[]
}

function withExtraFolders(args: readonly string[], cwd: string, folders: readonly string[]): readonly string[] {
  const extra = folders.filter((folder) => !isInsideFolder(cwd, folder))
  return [...args, ...extra.flatMap((folder) => ['--add-dir', folder])]
}

const NOTE_LANGUAGE_NAMES: Readonly<Record<NoteLanguage, string>> = { sr: 'Serbian', en: 'English' }

export function notesLanguageLine(language: NoteLanguage): string {
  return `Write notes, topics and proposals in ${NOTE_LANGUAGE_NAMES[language]} (notesLanguage: ${language} in ${SETTINGS_FILE}).`
}

function dataFolderLine(dataRoot: string): string {
  return `The Alexandria data folder is ${dataRoot}. The paths videos/, topics/, improvements/, INDEX.md, ${PROJECTS_FILE} and ${SETTINGS_FILE} are in this folder.`
}

async function jobLaunch({ repoRoot, dataRoot }: LibraryRoots, request: AgentJobRequest, env: NodeJS.ProcessEnv, { notesLanguage, videoProcessing }: LibrarySettings): Promise<JobLaunch> {
  const libraryLines = [dataFolderLine(dataRoot), notesLanguageLine(notesLanguage)]
  if (request.kind === 'video' && request.agent === 'codex') {
    const model = videoProcessing.models.codex || env[CODEX_MODEL_ENV]?.trim()
    const args = model ? [...CODEX_VIDEO_ARGS, '--model', model] : CODEX_VIDEO_ARGS
    return { cwd: repoRoot, args: [...withExtraFolders(args, repoRoot, [dataRoot]), '-'], context: libraryLines }
  }
  if (request.kind === 'video') {
    const args = claudeArgsFor('video', videoProcessing.models.claude)
    return { cwd: repoRoot, args: withExtraFolders(args, repoRoot, [dataRoot]), context: libraryLines }
  }
  if (request.kind !== 'ticket') return { cwd: repoRoot, args: withExtraFolders(CLAUDE_ARGS[request.kind], repoRoot, [dataRoot]), context: libraryLines }
  const project = await configuredProject(dataRoot, request.project)
  const folder = await projectFolder(project)
  const repositoryLines = [
    ...(project === undefined ? [] : [`The project repository is ${project.url}.`, `The ticket tracker of the project is "${project.tracker}".`]),
    ...(folder === null ? [] : [`The local copy of the project repository is ${folder}.`]),
  ]
  const folders = folder === null ? [dataRoot] : [dataRoot, folder]
  return { cwd: repoRoot, args: withExtraFolders(CLAUDE_ARGS.ticket, repoRoot, folders), context: [...libraryLines, ...repositoryLines] }
}

interface JobSpawn {
  jobRequest: AgentJobRequest
  language: UiLanguage
  messages: ServerMessages
  executable: AgentCommand
  launch: JobLaunch
  env: NodeJS.ProcessEnv
  agent: VideoAgent
  git: GitRunner
  published: boolean
  baseline: ReadonlySet<string> | null | undefined
}

export function agentJobEndpoint(roots: LibraryRoots, library: LibraryGit): Plugin {
  const root = path.resolve(roots.dataRoot)
  const repoRoot = path.resolve(roots.repoRoot)
  const entries = new Map<string, JobEntry>()
  let openGroup: PublishGroup | null = null
  let publishing: Promise<void> = Promise.resolve()
  let syncTimer: ReturnType<typeof setInterval> | null = null
  let logWarning = (message: string) => console.warn(message)
  let logInfo = (message: string) => console.info(message)

  const snapshotOf = (entry: JobEntry): AgentJob => ({ ...entry.job, tail: entry.handle ? entry.handle.tail() : entry.job.tail })

  const snapshots = (): AgentJob[] => [...entries.values()].reverse().map(snapshotOf)

  const runningEntries = () => [...entries.values()].filter((entry) => entry.handle !== null)

  const activeEntries = () => [...entries.values()].filter((entry) => isActiveStatus(entry.job.status))

  const pruneFinished = () => {
    const finished = [...entries.values()].filter((entry) => !isActiveStatus(entry.job.status))
    for (const entry of finished.slice(0, Math.max(0, finished.length - KEPT_FINISHED_JOBS))) entries.delete(entry.job.id)
  }

  const killRunning = () => {
    for (const entry of runningEntries()) entry.handle?.killNow()
  }

  const assertCanStart = (request: AgentJobRequest, messages: ServerMessages) => {
    const conflict = runningConflict(request, request.kind === 'remove-video' ? activeEntries() : runningEntries(), messages.jobs)
    if (conflict !== null) throw new RequestError(409, conflict)
  }

  const syncWhenIdle = async () => {
    if (activeEntries().length > 0) return
    const outcome = await library.sync()
    const message = describeSync(outcome)
    if (message === null) return
    if (outcome.kind === 'failed') logWarning(message)
    else logInfo(message)
  }

  const scheduleSync = () => {
    void library.exclusive(syncWhenIdle).catch(() => undefined)
  }

  const jobBaseline = async (git: GitRunner): Promise<ReadonlySet<string> | null | undefined> => {
    if (openGroup !== null) return undefined
    await publishing
    return changedLibraryPaths(git).catch(() => null)
  }

  const finishEntry = (entry: JobEntry, fields: Partial<AgentJob>) => {
    entry.job = { ...entry.job, endedAt: new Date().toISOString(), ...fields }
    pruneFinished()
  }

  const publishGroup = async (group: PublishGroup, git: GitRunner) => {
    const waiting = group.entries.filter((entry) => entry.job.status === 'publishing')
    if (waiting.length === 0) return
    let outcome: PublishOutcome
    if (group.before === null) outcome = { kind: 'unknown-baseline' }
    else if (group.entries.some((entry) => entry.outcome !== 'done')) outcome = { kind: 'group-failed' }
    else {
      for (const entry of waiting) entry.job = { ...entry.job, message: serverMessagesFor(entry.language).jobs.committing }
      outcome = await publishLibraryChanges(git, group.before, root, waiting.map((entry) => entry.request))
      if (outcome.kind === 'push-failed' && runningEntries().length === 0) {
        const synced = await library.sync()
        if (synced.kind === 'synced') outcome = { kind: 'pushed', hash: (await git(['rev-parse', '--short', 'HEAD'])).trim(), skipped: outcome.skipped }
      }
    }
    for (const entry of waiting) {
      const published = describePublish(outcome, entry.language)
      const warning = [entry.job.warning, published.warning].filter((text) => text !== null).join(' ') || null
      const message = `${doneMessage(entry.job.warning, serverMessagesFor(entry.language))} ${published.message}`
      finishEntry(entry, { status: 'done', message, warning })
    }
  }

  const closeGroupMember = (entry: JobEntry, git: GitRunner) => {
    const group = openGroup
    if (group === null || !group.entries.includes(entry)) return
    if (group.entries.some((member) => member.handle !== null)) {
      if (entry.job.status === 'publishing') entry.job = { ...entry.job, message: serverMessagesFor(entry.language).jobs.waitingForGroup }
      return
    }
    openGroup = null
    publishing = publishing
      .then(() => library.exclusive(() => publishGroup(group, git)))
      .catch(() => undefined)
      .then(scheduleSync)
  }

  const startJob = async (request: IncomingMessage) => {
    const language = requestLanguage(request)
    const messages = serverMessagesFor(language)
    assertJsonRequest(request)
    const body = await readJsonBody(request)
    await library.exclusive(syncWhenIdle)
    const settings = await readLibrarySettings(root)
    const parsed = parseJobRequest(body, language, settings.videoProcessing.agent)
    if (!parsed.ok) throw new RequestError(400, parsed.message)
    const jobRequest = parsed.value
    assertCanStart(jobRequest, messages)
    await verifyOnDisk(root, jobRequest, language)
    const agent = jobRequest.kind === 'video' ? jobRequest.agent : 'claude'
    const env = await childEnvironment()
    env[DATA_DIR_ENV] = root
    const executable = resolveAgentCommand(agent, pathVariableValue(process.env)) ?? resolveAgentCommand(agent, pathVariableValue(env))
    if (executable === null) throw new RequestError(500, messages.jobs.cliMissing(VIDEO_AGENTS[agent]))
    const launch = await jobLaunch({ repoRoot, dataRoot: root }, jobRequest, env, settings)
    const git = library.git
    const published = await isOwnRepository(git, root)
    let baseline = published ? await jobBaseline(git) : undefined
    while (published && openGroup === null && baseline === undefined) baseline = await jobBaseline(git)
    return library.exclusive(async () => {
      assertCanStart(jobRequest, messages)
      return spawnJob({ jobRequest, language, messages, executable, launch, env, agent, git, published, baseline })
    })
  }

  const spawnJob = ({ jobRequest, language, messages, executable, launch, env, agent, git, published, baseline }: JobSpawn): AgentJob => {
    const job: AgentJob = {
      id: randomUUID(),
      kind: jobRequest.kind,
      label: jobLabel(jobRequest, language),
      status: 'running',
      message: messages.jobs.running,
      startedAt: new Date().toISOString(),
      endedAt: null,
      exitCode: null,
      warning: null,
      tail: [],
      logPath: defaultLogPath(jobRequest.kind),
    }
    const handle = runProcess({
      command: executable.command,
      args: [...executable.args, ...launch.args],
      cwd: launch.cwd,
      stdinText: [orderText(jobRequest), ...launch.context].join('\n\n'),
      timeoutMs: JOB_TIME_LIMIT_MS,
      logPath: job.logPath,
      tailLines: TAIL_LINES,
      env,
      ...(agent === 'codex'
        ? {
            formatLine: createCodexStreamFormatter(language),
            isFailureLine: isCodexFailureLine,
            failureReason: codexFailureReason,
          }
        : {
            formatLine: createClaudeStreamFormatter(language),
            isFailureLine: isClaudeFailureLine,
            failureReason: (line) => claudeFailureReason(line, language),
            warningLine: (line) => claudeWarning(line, language),
          }),
    })
    const entry: JobEntry = { job, language, request: jobRequest, handle, outcome: null }
    entries.set(job.id, entry)
    if (published) {
      openGroup ??= { before: baseline ?? null, entries: [] }
      openGroup.entries.push(entry)
    }
    void handle.done.then(async (result) => {
      if (result.outcome === 'done' && jobRequest.kind === 'video' && jobRequest.agent === 'codex' && !(await hasCompletedVideo(root, jobRequest.url))) {
        result = { ...result, outcome: 'failed', reason: messages.jobs.incompleteVideo }
      }
      entry.job = { ...entry.job, tail: handle.tail(), exitCode: result.exitCode, warning: result.warning ?? null }
      entry.handle = null
      entry.outcome = result.outcome
      if (published && result.outcome === 'done') {
        entry.job = { ...entry.job, status: 'publishing', message: messages.jobs.preparingCommit }
      } else {
        finishEntry(entry, { status: result.outcome === 'timeout' ? 'failed' : result.outcome, message: endMessage(result, messages) })
      }
      if (published) closeGroupMember(entry, git)
      else scheduleSync()
    })
    return snapshotOf(entry)
  }

  const cancelJob = async (request: IncomingMessage) => {
    const messages = serverMessagesFor(requestLanguage(request))
    assertJsonRequest(request)
    const entry = entries.get(parseJobId(await readJsonBody(request), messages))
    if (entry === undefined || entry.handle === null) throw new RequestError(409, messages.jobs.notRunning)
    entry.job = { ...entry.job, message: serverMessagesFor(entry.language).jobs.cancelling }
    entry.handle.cancel()
    return snapshotOf(entry)
  }

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const language = requestLanguage(request)
    const messages = serverMessagesFor(language)
    assertTrustedRequest(request)
    const route = new URL(request.url ?? '/', 'http://localhost').pathname
    if (route === AGENT_JOB_ROUTES.settings) {
      if (request.method === 'GET') {
        const { videoProcessing } = await readLibrarySettings(root)
        sendJson(response, 200, { ok: true, settings: videoProcessing })
        return
      }
      if (request.method !== 'POST') throw new RequestError(405, messages.videoSettings.invalidMethod)
      assertJsonRequest(request)
      const settings = parseVideoSettings(await readJsonBody(request))
      if (settings === null) throw new RequestError(400, messages.videoSettings.invalidBody)
      await library.exclusive(async () => {
        await saveLibraryVideoSettings(root, settings, language)
        const committed = describeCommit(await library.commit([SETTINGS_FILE], 'Change the video processing settings'))
        if (committed !== null) logWarning(committed)
      })
      sendJson(response, 200, { ok: true, settings })
      return
    }
    if (route === AGENT_JOB_ROUTES.jobs) {
      if (request.method !== 'GET') throw new RequestError(405, messages.request.getOnly)
      sendJson(response, 200, { ok: true, jobs: snapshots() })
      return
    }
    if (route === AGENT_JOB_ROUTES.start || route === AGENT_JOB_ROUTES.cancel) {
      if (request.method !== 'POST') throw new RequestError(405, messages.request.postOnly)
      const job = route === AGENT_JOB_ROUTES.start ? await startJob(request) : await cancelJob(request)
      sendJson(response, route === AGENT_JOB_ROUTES.start ? 202 : 200, { ok: true, job })
      return
    }
    throw new RequestError(404, messages.request.unknownRoute)
  }

  return {
    name: 'alexandria-agent-job-endpoint',
    apply: 'serve',
    configureServer(server) {
      logWarning = (message) => server.config.logger.warn(message, { timestamp: true })
      logInfo = (message) => server.config.logger.info(message, { timestamp: true })
      scheduleSync()
      syncTimer = setInterval(scheduleSync, LIBRARY_SYNC_INTERVAL_MS)
      syncTimer.unref()
      process.once('exit', killRunning)
      server.middlewares.use(AGENT_JOB_BASE, (request, response) => {
        void handle(request, response).catch((error: unknown) =>
          sendError(response, error, serverMessagesFor(requestLanguage(request)).jobs.requestFailed),
        )
      })
    },
    closeServer() {
      if (syncTimer !== null) clearInterval(syncTimer)
      killRunning()
      process.off('exit', killRunning)
    },
  }
}
