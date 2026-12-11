import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

export async function readVideoFolders(root: string) {
  const notes = new Map<string, string>()
  const transcriptPaths = new Set<string>()
  const entries = await readdir(path.join(root, 'videos'), { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const folder = path.join(root, 'videos', entry.name)
    const note = await readFile(path.join(folder, 'note.md'), 'utf8').catch(() => null)
    if (note !== null) notes.set(`videos/${entry.name}/note.md`, note)
    const transcript = await stat(path.join(folder, 'transcript.md')).catch(() => null)
    if (transcript?.isFile()) transcriptPaths.add(`videos/${entry.name}/transcript.md`)
  }
  return { notes, transcriptPaths }
}
