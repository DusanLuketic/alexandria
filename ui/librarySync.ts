import { gitRunner, hasUpstream, isOwnRepository, type GitRunner } from './libraryPublish.ts'

export type SyncOutcome =
  | { kind: 'not-a-repository' }
  | { kind: 'no-upstream' }
  | { kind: 'synced'; pulled: number; pushed: number }
  | { kind: 'failed'; error: string }

export type CommitOutcome =
  | { kind: 'not-a-repository' }
  | { kind: 'no-changes' }
  | { kind: 'committed'; pushed: boolean | null }
  | { kind: 'failed'; error: string }

export const PROPOSALS_FOLDER = 'improvements'
export const TICKET_SYNC_COMMIT_MESSAGE = 'Sync the proposal status with the tickets'

export function proposalFilePath(project: string): string {
  return `${PROPOSALS_FOLDER}/${project}.md`
}

export function statusCommitMessage({ project, id, status }: { project: string; id: string; status: string }): string {
  return `Change the proposal ${project}/${id} to ${status}`
}

export interface LibraryGit {
  git: GitRunner
  exclusive: <T>(task: () => Promise<T>) => Promise<T>
  sync: () => Promise<SyncOutcome>
  commit: (paths: readonly string[], message: string) => Promise<CommitOutcome>
}

function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text.split(/\r?\n/)[0] ?? text
}

async function commitCount(git: GitRunner, range: string): Promise<number> {
  return Number((await git(['rev-list', '--count', range])).trim())
}

export async function syncLibrary(git: GitRunner, folder: string): Promise<SyncOutcome> {
  try {
    if (!(await isOwnRepository(git, folder))) return { kind: 'not-a-repository' }
    if (!(await hasUpstream(git))) return { kind: 'no-upstream' }
    await git(['fetch', '--quiet'])
    const pulled = await commitCount(git, 'HEAD..@{u}')
    if (pulled > 0) {
      try {
        await git(['rebase', '--autostash', '--quiet', '@{u}'])
      } catch (error) {
        await git(['rebase', '--abort']).catch(() => undefined)
        throw error
      }
    }
    const pushed = await commitCount(git, '@{u}..HEAD')
    if (pushed > 0) await git(['push', '--quiet'])
    return { kind: 'synced', pulled, pushed }
  } catch (error) {
    return { kind: 'failed', error: errorText(error) }
  }
}

export async function commitLibraryFiles(git: GitRunner, folder: string, paths: readonly string[], message: string): Promise<CommitOutcome> {
  try {
    if (!(await isOwnRepository(git, folder))) return { kind: 'not-a-repository' }
    const changed = await git(['status', '--porcelain', '--untracked-files=all', '--', ...paths])
    if (changed.trim() === '') return { kind: 'no-changes' }
    await git(['add', '--all', '--', ...paths])
    await git(['commit', '--quiet', '-m', message, '--', ...paths])
    if (!(await hasUpstream(git))) return { kind: 'committed', pushed: null }
    const pushed = await git(['push', '--quiet']).then(
      () => true,
      () => false,
    )
    return { kind: 'committed', pushed }
  } catch (error) {
    return { kind: 'failed', error: errorText(error) }
  }
}

export function createExclusiveQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve()
  return (task) => {
    const run = tail.then(task)
    tail = run.catch(() => undefined)
    return run
  }
}

export function createLibraryGit(dataRoot: string, env: NodeJS.ProcessEnv = process.env): LibraryGit {
  const git = gitRunner(dataRoot, env)
  return {
    git,
    exclusive: createExclusiveQueue(),
    sync: () => syncLibrary(git, dataRoot),
    commit: (paths, message) => commitLibraryFiles(git, dataRoot, paths, message),
  }
}

export function describeSync(outcome: SyncOutcome): string | null {
  if (outcome.kind === 'failed') return `The library sync failed: ${outcome.error}`
  if (outcome.kind !== 'synced' || (outcome.pulled === 0 && outcome.pushed === 0)) return null
  return `The library sync received ${outcome.pulled} and sent ${outcome.pushed} commits.`
}

export function describeCommit(outcome: CommitOutcome): string | null {
  if (outcome.kind === 'failed') return `The library commit failed: ${outcome.error}`
  if (outcome.kind === 'committed' && outcome.pushed === false) return 'The library commit is local. The next sync sends it.'
  return null
}
