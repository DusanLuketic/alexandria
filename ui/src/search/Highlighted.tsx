import { useMemo } from 'react'
import type { ParsedQuery } from './query'
import { segmentText } from './snippet'

interface HighlightedProps {
  text: string
  query: ParsedQuery
  extraTerms?: string[]
}

export function Highlighted({ text, query, extraTerms }: HighlightedProps) {
  const segments = useMemo(() => segmentText(text, query, extraTerms), [text, query, extraTerms])
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? <mark key={index}>{segment.text}</mark> : <span key={index}>{segment.text}</span>,
      )}
    </>
  )
}
