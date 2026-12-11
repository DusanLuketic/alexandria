import { useEffect, useId, useState, type FormEvent } from 'react'
import { usePageTitle } from '@/app/usePageTitle'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isVideoAgent, type VideoAgent } from '@/content/agentJobs'
import { isModelId, MAX_MODEL_LENGTH, type VideoSettings } from '@/content/videoSettings'
import { m } from '@/i18n'
import { loadVideoSettings, saveVideoSettings } from '@/jobs/agentJobStore'

const PROVIDERS: Record<VideoAgent, string> = { claude: 'Anthropic · Claude Code', codex: 'OpenAI · Codex' }
const MODELS: Record<VideoAgent, Record<string, string>> = {
  claude: {
    'claude-sonnet-5-5': 'Sonnet 5.5',
    'claude-opus-5-5': 'Opus 5.5',
    'claude-haiku-5-5': 'Haiku 5.5',
    sonnet: m.jobs.settings.automaticModelVersion('Sonnet'),
    opus: m.jobs.settings.automaticModelVersion('Opus'),
    haiku: m.jobs.settings.automaticModelVersion('Haiku'),
  },
  codex: {
    'gpt-6.2-sol': 'GPT‑6.2 Sol',
    'gpt-6.2-astra': 'GPT‑6.2 Astra',
    'gpt-6.1-sol': 'GPT‑6.1 Sol',
    'gpt-6.1-terra': 'GPT‑6.1 Terra',
    'gpt-6-luna': 'GPT‑6 Luna',
  },
}
const DEFAULT_MODEL = '@default'
const CUSTOM_MODEL = '@custom'

function usesCustomModel(agent: VideoAgent, model: string): boolean {
  return model !== '' && !Object.hasOwn(MODELS[agent], model)
}

function VideoSettingsForm({ initial }: { initial: VideoSettings }) {
  const [draft, setDraft] = useState(initial)
  const [custom, setCustom] = useState({
    claude: usesCustomModel('claude', initial.models.claude),
    codex: usesCustomModel('codex', initial.models.codex),
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const providerId = useId()
  const modelId = useId()
  const hintId = useId()
  const customId = useId()
  const { agent, models } = draft
  const choices = MODELS[agent]
  const selectedModel = custom[agent] ? CUSTOM_MODEL : models[agent] || DEFAULT_MODEL

  function changeModel(model: string) {
    setDraft((current) => ({ ...current, models: { ...current.models, [agent]: model } }))
    setSaved(false)
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const next = { claude: models.claude.trim(), codex: models.codex.trim() }
    const invalid = (['claude', 'codex'] as const).find((provider) => custom[provider] && !isModelId(next[provider]))
    if (invalid !== undefined) {
      setError(m.jobs.settings.invalidModel(PROVIDERS[invalid]))
      return
    }
    setSaving(true)
    setError('')
    try {
      await saveVideoSettings({ agent, models: next })
      setDraft({ agent, models: next })
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : m.jobs.settings.saveFailed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="flex max-w-md flex-col gap-6" onSubmit={(event) => void save(event)}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={providerId}>{m.jobs.settings.provider}</FieldLabel>
          <Select value={agent} disabled={saving} onValueChange={(value) => {
            if (!isVideoAgent(value)) return
            setDraft((current) => ({ ...current, agent: value }))
            setSaved(false)
            setError('')
          }}>
            <SelectTrigger id={providerId} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(PROVIDERS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={modelId}>{m.jobs.settings.model}</FieldLabel>
          <Select value={selectedModel} disabled={saving} onValueChange={(value) => {
            if (typeof value !== 'string' || value === selectedModel) return
            setCustom((current) => ({ ...current, [agent]: value === CUSTOM_MODEL }))
            changeModel(value === DEFAULT_MODEL || value === CUSTOM_MODEL ? '' : value)
          }}>
            <SelectTrigger id={modelId} className="w-full" aria-describedby={hintId}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={DEFAULT_MODEL}>{m.jobs.settings.defaultModel}</SelectItem>
              {Object.entries(choices).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              <SelectItem value={CUSTOM_MODEL}>{m.jobs.settings.customModel}</SelectItem>
            </SelectContent>
          </Select>
          <FieldDescription id={hintId}>{m.jobs.settings.modelHint}</FieldDescription>
        </Field>
        {custom[agent] ? (
          <Field>
            <FieldLabel htmlFor={customId}>{m.jobs.settings.modelId}</FieldLabel>
            <Input
              id={customId}
              value={models[agent]}
              onChange={(event) => changeModel(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={MAX_MODEL_LENGTH}
              disabled={saving}
            />
          </Field>
        ) : null}
      </FieldGroup>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>{saving ? m.jobs.settings.saving : m.jobs.settings.save}</Button>
        <span role="status" className="text-sm text-muted-foreground">{saved ? m.jobs.settings.saved : ''}</span>
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </form>
  )
}

export function SettingsPage() {
  usePageTitle(m.app.nav.settings)
  const [settings, setSettings] = useState<VideoSettings | null>(null)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadVideoSettings(controller.signal).then((preferences) => {
      if (!controller.signal.aborted) setSettings(preferences)
    }, (error: unknown) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : m.jobs.settings.loadFailed)
    })
    return () => controller.abort()
  }, [attempt])

  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-8 pb-20 sm:px-8 sm:pt-14">
      <h1 className="font-heading text-[2.6rem] leading-none font-semibold tracking-[-0.02em] sm:text-6xl">{m.app.nav.settings}</h1>
      <section className="mt-10 flex flex-col gap-6 border-t pt-6" aria-labelledby="video-settings-heading">
        <div className="flex flex-col gap-2">
          <h2 id="video-settings-heading" className="font-heading text-2xl font-semibold">{m.jobs.settings.heading}</h2>
          <p className="text-sm text-muted-foreground">{m.jobs.settings.description}</p>
        </div>
        {settings ? <VideoSettingsForm initial={settings} /> : loadError ? (
          <div className="flex flex-col items-start gap-3">
            <FieldError>{loadError}</FieldError>
            <Button type="button" variant="outline" onClick={() => { setLoadError(''); setAttempt((current) => current + 1) }}>
              {m.jobs.settings.retry}
            </Button>
          </div>
        ) : <p role="status" className="text-sm text-muted-foreground">{m.jobs.settings.loading}</p>}
      </section>
    </div>
  )
}
