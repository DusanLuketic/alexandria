interface MarkdownNode {
  type: string
  value?: string
  children?: MarkdownNode[]
  data?: { hName?: string; hProperties?: Record<string, string> }
}

const UNVERIFIED = /\(?\b(neprovereno|neprovereni|neproverena|neproverene|unverified)\b\)?/gi
const SKIPPED_PARENTS = new Set(['inlineCode', 'code', 'link'])

function splitText(value: string): MarkdownNode[] | null {
  const parts: MarkdownNode[] = []
  let cursor = 0
  for (const match of value.matchAll(UNVERIFIED)) {
    const start = match.index ?? 0
    if (start > cursor) parts.push({ type: 'text', value: value.slice(cursor, start) })
    parts.push({
      type: 'unverified',
      data: { hName: 'span', hProperties: { dataUnverified: 'true' } },
      children: [{ type: 'text', value: match[1] ?? match[0] }],
    })
    cursor = start + match[0].length
  }
  if (parts.length === 0) return null
  if (cursor < value.length) parts.push({ type: 'text', value: value.slice(cursor) })
  return parts
}

function transform(node: MarkdownNode) {
  if (!node.children || SKIPPED_PARENTS.has(node.type)) return
  const nextChildren: MarkdownNode[] = []
  for (const child of node.children) {
    if (child.type === 'text' && child.value) {
      const replaced = splitText(child.value)
      if (replaced) {
        nextChildren.push(...replaced)
        continue
      }
    }
    transform(child)
    nextChildren.push(child)
  }
  node.children = nextChildren
}

export function remarkUnverified() {
  return (tree: object) => {
    transform(tree as MarkdownNode)
  }
}
