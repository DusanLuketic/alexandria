const noteModules = import.meta.glob<string>('@data/videos/*/note.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const topicModules = import.meta.glob<string>('@data/topics/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const improvementModules = import.meta.glob<string>('@data/improvements/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const projectsConfigModules = import.meta.glob<string>('@data/projects.json', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const transcriptModules = import.meta.glob<string>('@data/videos/*/transcript.md', {
  query: '?raw',
  import: 'default',
})

const DATA_PATH = /(?:^|\/)((?:videos\/[^/]+\/(?:note|transcript)\.md)|(?:topics|improvements)\/[^/]+\.md)$/

function dataPathOf(modulePath: string): string {
  return DATA_PATH.exec(modulePath)?.[1] ?? modulePath
}

function mapByDataPath<T>(modules: Record<string, T>): Map<string, T> {
  return new Map(Object.entries(modules).map(([modulePath, value]) => [dataPathOf(modulePath), value]))
}

export const noteSources = mapByDataPath(noteModules)
export const topicSources = mapByDataPath(topicModules)
export const improvementSources = mapByDataPath(improvementModules)
export const transcriptLoaders = mapByDataPath(transcriptModules)
export const projectsConfigSource: string | undefined = Object.values(projectsConfigModules)[0]
