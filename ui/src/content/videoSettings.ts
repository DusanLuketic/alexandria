import { DEFAULT_VIDEO_AGENT, isVideoAgent, type VideoAgent } from './agentJobs.ts'

export interface VideoSettings {
  agent: VideoAgent
  models: Record<VideoAgent, string>
}

export const DEFAULT_VIDEO_SETTINGS: VideoSettings = {
  agent: DEFAULT_VIDEO_AGENT,
  models: { claude: 'sonnet', codex: '' },
}

export const MAX_MODEL_LENGTH = 160

export function isModelId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_MODEL_LENGTH && /^[a-z0-9][\w.:/[\]-]*$/i.test(value)
}

export function parseVideoSettings(value: unknown): VideoSettings | null {
  if (typeof value !== 'object' || value === null || !('agent' in value) || !isVideoAgent(value.agent)) return null
  if (!('models' in value) || typeof value.models !== 'object' || value.models === null) return null
  const models = value.models as Record<string, unknown>
  const claude = models.claude
  const codex = models.codex
  if (claude !== '' && !isModelId(claude)) return null
  if (codex !== '' && !isModelId(codex)) return null
  return { agent: value.agent, models: { claude, codex } }
}
