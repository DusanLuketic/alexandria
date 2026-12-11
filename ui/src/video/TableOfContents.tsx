import { useEffect, useState } from 'react'
import type { NoteHeading } from '@/content/notes'
import { m } from '@/i18n'
import { scrollBehavior } from '@/lib/hooks'
import { cn } from '@/lib/utils'

interface TableOfContentsProps {
  headings: NoteHeading[]
}

function useActiveHeading(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  useEffect(() => {
    const elements = ids.map((id) => document.getElementById(id)).filter((element): element is HTMLElement => element !== null)
    if (elements.length === 0) return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top)
          else visible.delete(entry.target.id)
        }
        const firstVisible = ids.find((id) => visible.has(id))
        if (firstVisible) {
          setActive(firstVisible)
          return
        }
        let lastAbove: string | null = null
        for (const element of elements) {
          if (element.getBoundingClientRect().top < 120) lastAbove = element.id
        }
        if (lastAbove) setActive(lastAbove)
      },
      { rootMargin: '-72px 0px -62% 0px', threshold: [0, 1] },
    )
    for (const element of elements) observer.observe(element)
    return () => observer.disconnect()
  }, [ids])
  return active
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  const [ids] = useState(() => headings.map((heading) => heading.id))
  const active = useActiveHeading(ids)

  if (headings.length === 0) return null

  const jumpTo = (id: string) => {
    const element = document.getElementById(id)
    if (!element) return
    element.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
    element.focus({ preventScroll: true })
  }

  return (
    <nav aria-label={m.video.noteContents} className="text-sm">
      <h2 className="mb-3 font-heading text-base font-semibold">{m.video.contents}</h2>
      <ol className="flex flex-col border-l">
        {headings.map((heading) => (
          <li key={heading.id}>
            <button
              type="button"
              onClick={() => jumpTo(heading.id)}
              aria-current={active === heading.id ? 'location' : undefined}
              className={cn(
                '-ml-px block w-full border-l-2 border-transparent py-1 text-left leading-snug text-muted-foreground transition-colors hover:text-foreground',
                heading.level === 2 ? 'pl-3' : 'pl-6 text-[0.8125rem]',
                active === heading.id && 'border-primary font-medium text-foreground',
              )}
            >
              {heading.text}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
