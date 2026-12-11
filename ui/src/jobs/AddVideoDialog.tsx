import { useId, useMemo, useState } from 'react'
import { PlayIcon, PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { OrderActions } from '@/components/OrderActions'
import { parseYoutubeUrl, videoOrderText } from '@/content/agentJobs'
import { library } from '@/content/library'
import { m, uiLanguage } from '@/i18n'
import { parseYoutubeId } from '@/player/youtube'
import { useStartAgent } from './useStartAgent'

export function AddVideoDialog() {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const { start, starting, error, clearError } = useStartAgent()
  const inputId = useId()

  const parsed = useMemo(() => parseYoutubeUrl(url, uiLanguage), [url])
  const existing = useMemo(
    () => (parsed.ok ? library.videos.find((video) => parseYoutubeId(video.url) === parsed.value.id) : undefined),
    [parsed],
  )
  const order = parsed.ok ? videoOrderText(parsed.value.url) : null
  const showError = !parsed.ok && url.trim() !== ''

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setUrl('')
      clearError()
    }
  }

  const runAgent = async () => {
    if (!parsed.ok || starting) return
    if (await start({ kind: 'video', url: parsed.value.url })) changeOpen(false)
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
            {error ? <FieldError>{error}</FieldError> : null}
          </Field>
          <OrderActions order={order} copyLabel={m.jobs.copyOrder} copyVariant={import.meta.env.DEV ? 'outline' : 'default'} className="items-end">
            {import.meta.env.DEV ? (
              <Button type="button" size="sm" onClick={() => void runAgent()} disabled={!parsed.ok || starting}>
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
