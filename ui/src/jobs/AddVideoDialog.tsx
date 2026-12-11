import { useEffect, useId, useMemo, useState } from 'react'
import { PlayIcon, PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OrderActions } from '@/components/OrderActions'
import { DEFAULT_VIDEO_AGENT, isVideoAgent, parseYoutubeUrl, VIDEO_AGENTS, videoOrderText, type VideoAgent } from '@/content/agentJobs'
import { library } from '@/content/library'
import type { VideoSettings } from '@/content/videoSettings'
import { m, uiLanguage } from '@/i18n'
import { parseYoutubeId } from '@/player/youtube'
import { loadVideoSettings } from './agentJobStore'
import { useStartAgent } from './useStartAgent'

export function AddVideoDialog() {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [agent, setAgent] = useState<VideoAgent>(DEFAULT_VIDEO_AGENT)
  const [settings, setSettings] = useState<VideoSettings | null>(null)
  const [settingsError, setSettingsError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const { start, starting, error, clearError } = useStartAgent()
  const inputId = useId()
  const agentId = useId()

  const parsed = useMemo(() => parseYoutubeUrl(url, uiLanguage), [url])
  const existing = useMemo(
    () => (parsed.ok ? library.videos.find((video) => parseYoutubeId(video.url) === parsed.value.id) : undefined),
    [parsed],
  )
  const order = parsed.ok ? videoOrderText(parsed.value.url) : null
  const showError = !parsed.ok && url.trim() !== ''

  useEffect(() => {
    if (!open || !import.meta.env.DEV) return
    const controller = new AbortController()
    void loadVideoSettings(controller.signal).then((preferences) => {
      if (controller.signal.aborted) return
      setSettings(preferences)
      setAgent(preferences.agent)
    }, (cause: unknown) => {
      if (!controller.signal.aborted) setSettingsError(cause instanceof Error ? cause.message : m.jobs.settings.loadFailed)
    })
    return () => controller.abort()
  }, [open, loadAttempt])

  const changeOpen = (next: boolean) => {
    setOpen(next)
    setSettings(null)
    setSettingsError('')
    if (!next) {
      setUrl('')
      clearError()
    }
  }

  const runAgent = async () => {
    if (!parsed.ok || starting || settings === null) return
    if (await start({ kind: 'video', url: parsed.value.url, agent })) changeOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PlusIcon />
          {m.jobs.addVideo.button}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{m.jobs.addVideo.title}</DialogTitle>
          <DialogDescription>
            {m.jobs.addVideo.description}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
          }}
        >
          <Field data-invalid={showError || undefined}>
            <FieldLabel htmlFor={inputId}>{m.jobs.addVideo.urlLabel}</FieldLabel>
            <Input
              id={inputId}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              aria-invalid={showError || undefined}
              onChange={(event) => {
                setUrl(event.target.value)
                clearError()
              }}
            />
            {showError && !parsed.ok ? <FieldError>{parsed.message}</FieldError> : null}
            {existing ? (
              <FieldDescription>
                {m.jobs.addVideo.existsBefore}
                <Link to={`/video/${existing.slug}`} onClick={() => changeOpen(false)}>
                  {existing.title}
                </Link>
                {m.jobs.addVideo.existsAfter}
              </FieldDescription>
            ) : null}
          </Field>
          {import.meta.env.DEV ? (
            <Field>
              <FieldLabel htmlFor={agentId}>{m.jobs.addVideo.agentLabel}</FieldLabel>
              <Select
                value={agent}
                disabled={starting || settings === null}
                onValueChange={(value) => {
                  if (!isVideoAgent(value)) return
                  setAgent(value)
                  clearError()
                }}
              >
                <SelectTrigger id={agentId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(VIDEO_AGENTS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {settings ? (
                <FieldDescription>{m.jobs.settings.modelInUse(settings.models[agent] || m.jobs.settings.defaultModel)}</FieldDescription>
              ) : settingsError ? (
                <div className="flex flex-wrap items-center gap-2">
                  <FieldError>{settingsError}</FieldError>
                  <Button type="button" variant="outline" size="sm" onClick={() => {
                    setSettingsError('')
                    setLoadAttempt((current) => current + 1)
                  }}>{m.jobs.settings.retry}</Button>
                </div>
              ) : <FieldDescription role="status">{m.jobs.settings.loading}</FieldDescription>}
              {error ? <FieldError>{error}</FieldError> : null}
            </Field>
          ) : null}
          <OrderActions order={order} copyLabel={m.jobs.copyOrder} copyVariant={import.meta.env.DEV ? 'outline' : 'default'} className="items-end">
            {import.meta.env.DEV ? (
              <Button type="button" size="sm" onClick={() => void runAgent()} disabled={!parsed.ok || starting || settings === null}>
                <PlayIcon />
                {starting ? m.jobs.starting : m.jobs.startAgent}
              </Button>
            ) : null}
          </OrderActions>
        </form>
      </DialogContent>
    </Dialog>
  )
}
