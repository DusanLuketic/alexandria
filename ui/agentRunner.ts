import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type RunOutcome = 'done' | 'failed' | 'cancelled' | 'timeout'

export interface RunResult {
  outcome: RunOutcome
  exitCode: number | null
  reason?: string
  warning?: string
}

export interface RunOptions {
  command: string
  args: readonly string[]
  cwd: string
  stdinText: string
  timeoutMs: number
  logPath: string
  tailLines: number
  env?: NodeJS.ProcessEnv
  formatLine?: (line: string) => string[]
  isFailureLine?: (line: string) => boolean
  failureReason?: (line: string) => string | null
  warningLine?: (line: string) => string | null
}

export interface RunHandle {
  pid: number | undefined
  logPath: string
  tail(): string[]
  cancel(): void
  killNow(): void
  done: Promise<RunResult>
}

const WINDOWS_TASKKILL = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe')

function taskkillArgs(pid: number): string[] {
  return ['/pid', String(pid), '/T', '/F']
}

function killTree(child: ChildProcess) {
  const pid = child.pid
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') {
    spawn(WINDOWS_TASKKILL, taskkillArgs(pid), { windowsHide: true, stdio: 'ignore', shell: false }).on('error', () => child.kill('SIGKILL'))
    return
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}

function killTreeSync(child: ChildProcess) {
  const pid = child.pid
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') {
    spawnSync(WINDOWS_TASKKILL, taskkillArgs(pid), { windowsHide: true, stdio: 'ignore', shell: false })
    return
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}

export function defaultLogPath(name: string): string {
  const folder = path.join(os.tmpdir(), 'alexandria-agent')
  mkdirSync(folder, { recursive: true })
  return path.join(folder, `${new Date().toISOString().replace(/[:.]/g, '-')}-${name}.log`)
}

class LineSplitter {
  private rest = ''
  private readonly onLine: (line: string) => void

  constructor(onLine: (line: string) => void) {
    this.onLine = onLine
  }

  push(chunk: string) {
    const parts = (this.rest + chunk).split(/\r?\n/)
    this.rest = parts.pop() ?? ''
    for (const part of parts) this.onLine(part)
  }

  flush() {
    if (this.rest !== '') this.onLine(this.rest)
    this.rest = ''
  }
}

export function runProcess(options: RunOptions): RunHandle {
  const lines: string[] = []
  const log = createWriteStream(options.logPath, { flags: 'a' })
  const remember = (line: string) => {
    lines.push(line)
    if (lines.length > options.tailLines) lines.splice(0, lines.length - options.tailLines)
  }
  let sawFailure = false
  let failureReason: string | null = null
  let warning: string | null = null
  const stdoutLines = new LineSplitter((line) => {
    if (options.isFailureLine?.(line)) sawFailure = true
    warning ??= options.warningLine?.(line) ?? null
    failureReason ??= options.failureReason?.(line) ?? null
    const formatted = options.formatLine ? options.formatLine(line) : [line]
    for (const item of formatted) remember(item)
  })
  const stderrLines = new LineSplitter((line) => {
    if (line.trim() !== '') remember(`[stderr] ${line}`)
  })

  const child = spawn(options.command, [...options.args], {
    cwd: options.cwd,
    env: options.env ?? process.env,
    shell: false,
    windowsHide: true,
    detached: process.platform !== 'win32',
    stdio: ['pipe', 'pipe', 'pipe'],
  })

  let stopReason: 'cancelled' | 'timeout' | null = null
  const timer = setTimeout(() => {
    stopReason ??= 'timeout'
    killTree(child)
  }, options.timeoutMs)

  child.stdout?.setEncoding('utf8')
  child.stderr?.setEncoding('utf8')
  child.stdout?.on('data', (chunk: string) => {
    log.write(chunk)
    stdoutLines.push(chunk)
  })
  child.stderr?.on('data', (chunk: string) => {
    log.write(chunk)
    stderrLines.push(chunk)
  })
  child.stdin?.on('error', () => undefined)
  child.stdin?.end(options.stdinText, 'utf8')

  const done = new Promise<RunResult>((resolve) => {
    let settled = false
    const finish = (result: RunResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      stdoutLines.flush()
      stderrLines.flush()
      log.end()
      resolve(result)
    }
    child.on('error', (error) => {
      remember(`[error] ${error.message}`)
      finish({ outcome: 'failed', exitCode: null })
    })
    child.on('close', (code) => {
      if (stopReason !== null) finish({ outcome: stopReason, exitCode: code })
      else if (code === 0 && !sawFailure) finish({ outcome: 'done', exitCode: code, ...(warning === null ? {} : { warning }) })
      else finish({ outcome: 'failed', exitCode: code, ...(failureReason === null ? {} : { reason: failureReason }) })
    })
  })

  return {
    pid: child.pid,
    logPath: options.logPath,
    tail: () => [...lines],
    cancel: () => {
      stopReason ??= 'cancelled'
      killTree(child)
    },
    killNow: () => {
      stopReason ??= 'cancelled'
      killTreeSync(child)
    },
    done,
  }
}
