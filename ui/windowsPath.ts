import { execFile } from 'node:child_process'
import path from 'node:path'

const MACHINE_KEY_ARGS = ['query', 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment', '/v', 'Path']
const USER_KEY_ARGS = ['query', 'HKCU\\Environment', '/v', 'Path']
const REGISTRY_TIMEOUT_MS = 3000
const REGISTRY_VALUE_LINE = /^\s*Path\s+REG_(?:EXPAND_)?SZ\s*(.*)$/im

export function parseRegistryPath(output: string): string | null {
  const match = REGISTRY_VALUE_LINE.exec(output)
  if (match === null) return null
  const value = (match[1] ?? '').trim()
  return value === '' ? null : value
}

export function expandEnvironmentReferences(value: string, env: NodeJS.ProcessEnv): string {
  const lookup = new Map<string, string>()
  for (const [name, text] of Object.entries(env)) {
    if (text !== undefined) lookup.set(name.toLowerCase(), text)
  }
  return value.replace(/%([^%;\\]+)%/g, (reference: string, name: string) => lookup.get(name.toLowerCase()) ?? reference)
}

function splitEntries(value: string): string[] {
  return value.split(';').filter((entry) => entry.trim() !== '')
}

function entryKey(entry: string): string {
  return entry.trim().replace(/[\\/]+$/, '').toLowerCase()
}

export function mergePathEntries(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>()
  const merged: string[] = []
  for (const list of lists) {
    for (const entry of list) {
      const key = entryKey(entry)
      if (key === '' || seen.has(key)) continue
      seen.add(key)
      merged.push(entry.trim())
    }
  }
  return merged
}

export function mergeWindowsPath(
  machineOutput: string | null,
  userOutput: string | null,
  processPath: string,
  env: NodeJS.ProcessEnv,
): string {
  const registry = [machineOutput, userOutput].map((output) => {
    const value = output === null ? null : parseRegistryPath(output)
    return value === null ? [] : splitEntries(expandEnvironmentReferences(value, env))
  })
  return mergePathEntries(registry[0] ?? [], registry[1] ?? [], splitEntries(processPath)).join(';')
}

export function pathVariableValue(env: NodeJS.ProcessEnv): string {
  for (const [name, value] of Object.entries(env)) {
    if (name.toLowerCase() === 'path' && value !== undefined) return value
  }
  return ''
}

export function withPath(env: NodeJS.ProcessEnv, value: string): NodeJS.ProcessEnv {
  const next: NodeJS.ProcessEnv = {}
  for (const [name, text] of Object.entries(env)) {
    if (name.toLowerCase() !== 'path') next[name] = text
  }
  next.Path = value
  return next
}

function registryExecutable(env: NodeJS.ProcessEnv): string {
  return path.win32.join(env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe')
}

function queryRegistry(executable: string, args: readonly string[]): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      execFile(executable, [...args], { timeout: REGISTRY_TIMEOUT_MS, windowsHide: true, encoding: 'utf8', shell: false }, (error, stdout) => {
        resolve(error === null ? stdout : null)
      })
    } catch {
      resolve(null)
    }
  })
}

export async function currentWindowsPath(env: NodeJS.ProcessEnv = process.env): Promise<string> {
  const inherited = pathVariableValue(env)
  try {
    const executable = registryExecutable(env)
    const [machine, user] = await Promise.all([queryRegistry(executable, MACHINE_KEY_ARGS), queryRegistry(executable, USER_KEY_ARGS)])
    if (machine === null && user === null) return inherited
    const merged = mergeWindowsPath(machine, user, inherited, env)
    return merged === '' ? inherited : merged
  } catch {
    return inherited
  }
}
