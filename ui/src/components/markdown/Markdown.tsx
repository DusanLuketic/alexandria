import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import { Link } from 'react-router'
import remarkGfm from 'remark-gfm'
import { Badge } from '@/components/ui/badge'
import { resolveLink } from '@/content/links'
import { stripMarkdown } from '@/content/text'
import { parseTimestamp } from '@/content/timestamps'
import { m } from '@/i18n'
import { cn } from '@/lib/utils'
import { remarkUnverified } from './remarkUnverified'
import { TimestampChip } from './TimestampChip'

interface MarkdownProps {
  markdown: string
  basePath: string
  headingIds?: Map<string, string>
  className?: string
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

const REMARK_PLUGINS = [remarkGfm, remarkUnverified]

function MarkdownLink({ basePath, href, children }: { basePath: string; href?: string; children?: ReactNode }) {
  const target = resolveLink(basePath, href)
  if (target.kind === 'external') {
    return (
      <a href={target.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    )
  }
  if (target.kind === 'internal') return <Link to={target.to}>{children}</Link>
  return <span className="text-muted-foreground">{children}</span>
}

function InlineCode({ children, className }: ComponentProps<'code'>) {
  const content = Children.toArray(children).map(textOf).join('')
  const trimmed = content.trim()
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const seconds = parseTimestamp(trimmed)
    if (seconds !== null) return <TimestampChip seconds={seconds} />
  }
  return <code className={className}>{children}</code>
}

function UnverifiedAwareSpan(props: ComponentProps<'span'> & { 'data-unverified'?: string }) {
  if (props['data-unverified']) {
    return (
      <Badge
        variant="outline"
        className="relative -top-px mx-0.5 h-auto px-1.5 py-0 font-sans text-[0.72em] font-medium text-muted-foreground"
        title={m.components.unverifiedTitle}
      >
        {props.children}
      </Badge>
    )
  }
  return <span {...props} />
}

export function Markdown({ markdown, basePath, headingIds, className }: MarkdownProps) {
  const components: Components = {
    a: ({ href, children }) => (
      <MarkdownLink basePath={basePath} href={href}>
        {children}
      </MarkdownLink>
    ),
    code: InlineCode,
    span: UnverifiedAwareSpan,
    h3: ({ children }) => {
      const text = stripMarkdown(textOf(children))
      const id = headingIds?.get(text)
      return (
        <h3 id={id} tabIndex={-1}>
          {children}
        </h3>
      )
    },
    h2: ({ children }) => <h3>{children}</h3>,
    h1: ({ children }) => <h3>{children}</h3>,
  }

  return (
    <div className={cn('reading', className)}>
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  )
}
