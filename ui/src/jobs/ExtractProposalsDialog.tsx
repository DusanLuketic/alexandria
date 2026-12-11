import { useId, useState } from 'react'
import { PlayIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { OrderActions } from '@/components/OrderActions'
import { proposalsOrderText, type ProposalSource } from '@/content/agentJobs'
import { canExtractProposals, projectKeysForArea } from '@/content/proposalProjects'
import { improvementProjects } from '@/content/improvements'
import { library, type Video } from '@/content/library'
import { m } from '@/i18n'
import { useStartAgent } from './useStartAgent'

type SourceType = ProposalSource['type']

type DialogTarget = { kind: 'project'; defaultProject: string } | { kind: 'video'; video: Video }

const SOURCE_LABELS: Record<SourceType, string> = {
  all: m.jobs.extract.sourceAll,
  video: m.jobs.extract.sourceVideo,
  topic: m.jobs.extract.sourceTopic,
}

function isSourceType(value: string): value is SourceType {
  return value === 'all' || value === 'video' || value === 'topic'
}

const options = improvementProjects.map((project) => ({ key: project.key, title: project.title }))
const videos = library.videos.filter(canExtractProposals)
const topics = library.topics.filter((item) => item.hasFile && item.videoSlugs.some((slug) => library.videoBySlug.get(slug)?.area !== 'ostalo'))

function optionsForVideo(slug: string) {
  const video = library.videoBySlug.get(slug)
  if (!video) return options
  const allowed = projectKeysForArea(video.area)
  return options.filter((option) => allowed.includes(option.key))
}

function initialProjects(target: DialogTarget): string[] {
  if (target.kind === 'video') return optionsForVideo(target.video.slug).map((option) => option.key)
  return [target.defaultProject]
}

function ExtractProposalsDialogView({ target }: { target: DialogTarget }) {
  const fixedVideo = target.kind === 'video' ? target.video : null
  const [open, setOpen] = useState(false)
  const [projects, setProjects] = useState<string[]>(() => initialProjects(target))
  const [sourceType, setSourceType] = useState<SourceType>(fixedVideo ? 'video' : 'all')
  const [folder, setFolder] = useState(fixedVideo?.slug ?? '')
  const [topic, setTopic] = useState('')
  const { start, starting, error, clearError } = useStartAgent()
  const sourceId = useId()
  const videoId = useId()
  const topicId = useId()

  const source: ProposalSource | null =
    sourceType === 'all' ? { type: 'all' } : sourceType === 'video' ? (folder ? { type: 'video', folder } : null) : topic ? { type: 'topic', topic } : null
  const visibleOptions = sourceType === 'video' && folder ? optionsForVideo(folder) : options
  const orderedProjects = visibleOptions.map((option) => option.key).filter((key) => projects.includes(key))
  const order = source && orderedProjects.length > 0 ? proposalsOrderText(orderedProjects, source) : null

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (next) setProjects(initialProjects(target))
    else clearError()
  }

  const changeFolder = (next: string) => {
    setFolder(next)
    const allowed = optionsForVideo(next).map((option) => option.key)
    setProjects((current) => {
      const kept = current.filter((key) => allowed.includes(key))
      return kept.length > 0 ? kept : allowed
    })
    clearError()
  }

  const runAgent = async () => {
    if (!source || orderedProjects.length === 0 || starting) return
    if (await start({ kind: 'proposals', projects: orderedProjects, source })) changeOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <SparklesIcon data-icon="inline-start" />
          {m.jobs.extract.button}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{m.jobs.extract.title}</DialogTitle>
          <DialogDescription>
            {fixedVideo
              ? m.jobs.extract.descriptionVideo
              : m.jobs.extract.descriptionAll}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
          }}
        >
          <FieldSet>
            <FieldLegend variant="label">{m.jobs.extract.projects}</FieldLegend>
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              spacing={1}
              value={projects}
              onValueChange={(values) => {
                setProjects(values)
                clearError()
              }}
              aria-label={m.jobs.extract.projects}
              className="flex-wrap justify-start"
            >
              {visibleOptions.map((option) => (
                <ToggleGroupItem key={option.key} value={option.key} className="rounded-full px-3">
                  {option.title}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {orderedProjects.length === 0 ? <FieldError>{m.jobs.extract.pickProject}</FieldError> : null}
          </FieldSet>
          {fixedVideo ? (
            <Field>
              <FieldLabel>{m.jobs.extract.source}</FieldLabel>
              <p className="text-sm">{fixedVideo.title}</p>
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor={sourceId}>{m.jobs.extract.source}</FieldLabel>
              <Select
                value={sourceType}
                onValueChange={(value) => {
                  if (isSourceType(value)) setSourceType(value)
                  clearError()
                }}
              >
                <SelectTrigger id={sourceId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SOURCE_LABELS) as SourceType[]).map((type) => (
                    <SelectItem key={type} value={type}>
                      {SOURCE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {!fixedVideo && sourceType === 'video' ? (
            <Field>
              <FieldLabel htmlFor={videoId}>{m.jobs.extract.video}</FieldLabel>
              <Select value={folder} onValueChange={changeFolder}>
                <SelectTrigger id={videoId} className="w-full">
                  <SelectValue placeholder={m.jobs.extract.pickVideo} />
                </SelectTrigger>
                <SelectContent>
                  {videos.map((video) => (
                    <SelectItem key={video.slug} value={video.slug}>
                      {video.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
          {sourceType === 'topic' ? (
            <Field>
              <FieldLabel htmlFor={topicId}>{m.jobs.extract.topic}</FieldLabel>
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger id={topicId} className="w-full">
                  <SelectValue placeholder={m.jobs.extract.pickTopic} />
                </SelectTrigger>
                <SelectContent>
                  {topics.map((item) => (
                    <SelectItem key={item.slug} value={item.slug}>
                      {item.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <OrderActions order={order} copyLabel={m.jobs.copyOrder} copyVariant={import.meta.env.DEV ? 'outline' : 'default'} className="items-end">
            {import.meta.env.DEV ? (
              <Button type="button" size="sm" onClick={() => void runAgent()} disabled={order === null || starting}>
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

export function ExtractProposalsDialog({ defaultProject }: { defaultProject: string }) {
  return <ExtractProposalsDialogView target={{ kind: 'project', defaultProject }} />
}

export function ExtractVideoProposalsDialog({ video }: { video: Video }) {
  return <ExtractProposalsDialogView target={{ kind: 'video', video }} />
}
