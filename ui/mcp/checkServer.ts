import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Client, type CallToolResult } from '@modelcontextprotocol/client'
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio'
import { DATA_DIR_ENV, DATA_FOLDERS, resolveDataRoot, uiRoot } from '../dataRoot.ts'
import { PROJECTS_FILE } from '../src/content/projectConfig'
import { isShownByDefault, isTrackedTicketUrl, type ProposalStatus } from '../src/content/proposalBlocks'
import { PROPOSAL_FIELD_SPELLINGS, spellingsOf } from '../src/content/vocabulary'

type Payload = Record<string, unknown>

const EXPECTED_TOOLS = [
  'library_overview',
  'list_projects',
  'list_proposals',
  'list_topics',
  'read_note',
  'read_proposal',
  'read_topic',
  'read_transcript',
  'remove_project',
  'search_videos',
  'set_project',
  'set_proposal_status',
  'sync_proposal_tickets',
]

const realDataRoot = resolveDataRoot()

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function textOf(result: CallToolResult): string {
  const block = result.content[0]
  assert(block?.type === 'text', 'The tool did not return text.')
  return block.text
}

function listOf(payload: Payload, key: string): Payload[] {
  const value = payload[key]
  assert(Array.isArray(value), `The field ${key} is not a list.`)
  return value as Payload[]
}

async function folderHash(root: string): Promise<string> {
  const hash = createHash('sha256')
  const names = (await readdir(path.join(root, 'improvements')).catch(() => [])).sort()
  for (const name of names) hash.update(name).update(await readFile(path.join(root, 'improvements', name)).catch(() => Buffer.alloc(0)))
  hash.update(await readFile(path.join(root, PROJECTS_FILE)).catch(() => Buffer.alloc(0)))
  return hash.digest('hex')
}

type Call = (name: string, args?: Payload) => Promise<Payload>
type CallFails = (name: string, args: Payload) => Promise<string>

async function checkProjects(call: Call, callFails: CallFails, libraryCopy: string, report: (tool: string, detail: string) => void) {
  const projectsFile = path.join(libraryCopy, PROJECTS_FILE)
  const before = await readFile(projectsFile, 'utf8').catch(() => null)
  const listed = listOf(await call('list_projects'), 'projects')
  report('list_projects', `${listed.length} projects: ${listed.map((project) => String(project.key)).join(', ')}`)

  const created = (await call('set_project', { url: 'git@github.com:primer/provera-projekta.git', areas: ['ai'] })).project as Payload
  assert(created.key === 'provera-projekta' && created.url === 'https://github.com/primer/provera-projekta', 'set_project did not make the key and the URL from the SSH address.')
  const renamed = (await call('set_project', { url: 'https://github.com/primer/provera-projekta', name: 'Provera' })).project as Payload
  assert(renamed.name === 'Provera' && JSON.stringify(renamed.areas) === '["ai"]', 'set_project did not keep the fields that were not given.')
  const tracked = (await call('set_project', { url: 'https://github.com/primer/provera-projekta', tracker: 'Linear, team ENG' })).project as Payload
  assert(tracked.tracker === 'Linear, team ENG' && tracked.name === 'Provera', 'set_project did not save the tracker.')
  const untracked = (await call('set_project', { url: 'https://github.com/primer/provera-projekta', tracker: '' })).project as Payload
  assert(untracked.tracker === '', 'set_project did not remove the tracker.')
  assert(listOf(await call('list_projects'), 'projects').length === listed.length + 1, 'list_projects does not show the new project.')
  assert(listOf(await call('list_proposals', { project: 'provera-projekta' }), 'proposals').length === 0, 'The new project is not in list_proposals.')
  await callFails('set_project', { url: 'not-a-url' })
  await callFails('set_project', { url: 'https://github.com/primer/drugi', key: 'Bad key' })
  await call('remove_project', { key: 'provera-projekta' })
  await callFails('remove_project', { key: 'provera-projekta' })
  const after = await readFile(projectsFile, 'utf8').catch(() => null)
  assert(before === null || after === before, 'Adding and then removing the project did not restore the file.')
  report('set_project', 'SSH URL -> key provera-projekta; a name change keeps the areas; bad URL and bad key -> error')
  report('remove_project', 'removed; second removal -> error; file same as before')
}

async function runChecks(client: Client, libraryCopy: string) {
  const report = (tool: string, detail: string) => console.log(`ok  ${tool}: ${detail}`)
  const call = async (name: string, args: Payload = {}): Promise<Payload> => {
    const result = await client.callTool({ name, arguments: args })
    assert(!result.isError, `${name} returned an error: ${textOf(result)}`)
    const payload = JSON.parse(textOf(result)) as Payload
    assert(typeof payload.notice === 'string', `${name} has no notice that the content is data.`)
    return payload
  }
  const callFails = async (name: string, args: Payload) => {
    const result = await client.callTool({ name, arguments: args })
    assert(result.isError === true, `${name} should return an error for ${JSON.stringify(args)}.`)
    return textOf(result)
  }

  const tools = (await client.listTools()).tools.map((tool) => tool.name).sort()
  assert(JSON.stringify(tools) === JSON.stringify(EXPECTED_TOOLS), `The tools do not match: ${tools.join(', ')}`)
  report('listTools', tools.join(', '))

  const overview = await call('library_overview')
  const videoCount = (overview.videos as Payload).total
  assert(typeof videoCount === 'number' && videoCount > 0, 'The library has no videos.')
  report('library_overview', `${videoCount} videos, ${listOf(overview, 'topics').length} topics, ${listOf(overview, 'projects').length} projects`)

  const aiVideos = listOf(await call('search_videos', { area: 'ai', limit: 3 }), 'videos')
  const first = aiVideos[0]
  assert(first !== undefined && aiVideos.every((video) => video.area === 'ai'), 'The search by area does not work.')
  const folder = String(first.folder)
  const titleWord = String(first.title).split(/\s+/).find((word) => word.length > 4) ?? String(first.title)
  const byText = await call('search_videos', { query: titleWord })
  assert(listOf(byText, 'videos').some((video) => video.folder === folder), `The search for the word "${titleWord}" did not find ${folder}.`)
  const byChannel = listOf(await call('search_videos', { channel: String(first.channel) }), 'videos')
  assert(byChannel.length > 0 && byChannel.every((video) => video.channel === first.channel), 'The search by channel does not work.')
  report('search_videos', `area ai -> ${aiVideos.length}, word "${titleWord}" -> ${String(byText.total)}, channel ${String(first.channel)} -> ${byChannel.length}`)

  const note = await call('read_note', { folder })
  assert(typeof note.markdown === 'string' && note.markdown.length > 100 && !note.markdown.startsWith('---'), 'The note has no text.')
  await callFails('read_note', { folder: '../INDEX' })
  report('read_note', `${folder} -> ${note.markdown.length} characters, ${listOf(note, 'proposals').length} proposals cite the video; unknown folder -> error`)

  const topics = listOf(await call('list_topics'), 'topics')
  const topicWithFile = topics.find((topic) => topic.hasFile === true && Number(topic.insights) > 0)
  assert(topicWithFile !== undefined, 'No topic has insights.')
  report('list_topics', `${topics.length} topics`)

  const topic = await call('read_topic', { slug: String(topicWithFile.slug) })
  const insights = listOf(topic, 'insights')
  assert(insights.length === Number(topicWithFile.insights), 'The number of insights of the topic does not match.')
  await callFails('read_topic', { slug: 'ne-postoji' })
  report('read_topic', `${String(topic.slug)} -> ${insights.length} insights, ${listOf(topic, 'videos').length} videos`)

  const withTranscript = listOf(await call('search_videos', { limit: 50 }), 'videos').find((video) => video.hasTranscript === true)
  assert(withTranscript !== undefined, 'No video has a transcript.')
  const transcriptFolder = String(withTranscript.folder)
  const slice = await call('read_transcript', { folder: transcriptFolder, from: '01:00', maxLines: 5 })
  assert(slice.returnedLines === 5 && typeof slice.nextFrom === 'string', 'The transcript part was not returned.')
  const next = await call('read_transcript', { folder: transcriptFolder, from: String(slice.nextFrom), maxLines: 1 })
  assert(String(next.text).startsWith(`[${String(slice.nextFrom)}]`), 'nextFrom does not continue the transcript.')
  await callFails('read_transcript', { folder: transcriptFolder, from: 'abc' })
  report('read_transcript', `${transcriptFolder} -> ${String(slice.totalLines)} lines, 5 returned from 01:00, nextFrom ${String(slice.nextFrom)}; bad time -> error`)

  const listed = await call('list_proposals')
  const proposals = listOf(listed, 'proposals')
  assert(proposals.every((proposal) => isShownByDefault(proposal.status as ProposalStatus | null)), 'The list without a filter returns proposals that are not in the status predlog.')
  assert(typeof listed.hidden === 'object' && listed.hidden !== null, 'The list has no count of hidden proposals.')
  const ticketOf = (proposal: Payload) => (proposal.ticket as { url?: string | null } | null)?.url ?? null
  const target = proposals.find((proposal) => proposal.status === 'predlog' && proposal.ticket === null)
  assert(target !== undefined, 'No proposal has the status predlog and no ticket.')
  const project = String(target.project)
  const id = String(target.id)
  const ofProject = listOf(await call('list_proposals', { project, status: 'predlog' }), 'proposals')
  assert(ofProject.every((proposal) => proposal.project === project && proposal.status === 'predlog'), 'The proposal filter does not work.')
  await callFails('list_proposals', { project: 'nepoznat' })
  report('list_proposals', `${proposals.length} with the status predlog, hidden ${JSON.stringify(listed.hidden)}; ${project} + predlog -> ${ofProject.length}`)

  const detail = await call('read_proposal', { project, id })
  assert(typeof detail.proposal === 'string' && detail.proposal !== '' && typeof detail.risk === 'string', 'The proposal has no fields.')
  await callFails('read_proposal', { project, id: 'ne-postoji' })
  report('read_proposal', `${project}/${id} -> status ${String(detail.status)}`)

  const projectFile = path.join(libraryCopy, 'improvements', `${project}.md`)
  const read = () => readFile(projectFile, 'utf8')
  const changedLineCount = (first: string, second: string) => {
    const left = first.split('\n')
    const right = second.split('\n')
    return Math.max(left.length, right.length) - left.filter((line, index) => line === right[index]).length
  }
  const before = await read()

  const approved = await call('set_proposal_status', { project, id, status: 'odobreno' })
  assert(approved.changed === true && changedLineCount(before, await read()) === 1, 'The approval did not change exactly one line.')
  await call('set_proposal_status', { project, id, status: 'predlog' })
  assert((await read()) === before, 'The change back to predlog did not restore the file.')

  const missingReason = await callFails('set_proposal_status', { project, id, status: 'odbijeno' })
  assert(missingReason.includes('reason'), 'A rejection without a reason was not refused.')
  const rejected = await call('set_proposal_status', { project, id, status: 'odbijeno', reason: 'MCP server check.' })
  assert(typeof rejected.decision === 'string' && /^\d{4}-\d{2}-\d{2}\. MCP server check\.$/.test(rejected.decision), 'The decision has no date and reason.')
  const rejectedFile = await read()
  const decisionLines = spellingsOf(PROPOSAL_FIELD_SPELLINGS.decision).map((field) => `- **${field}:** ${String(rejected.decision)}`)
  assert(decisionLines.some((line) => rejectedFile.includes(line)), 'The Decision field was not written.')
  assert(!listOf(await call('list_proposals', { project }), 'proposals').some((proposal) => proposal.id === id), 'A rejected proposal is in the list without a filter.')
  assert(listOf(await call('list_proposals', { project, status: 'odbijeno' }), 'proposals').some((proposal) => proposal.id === id), 'A rejected proposal is not under the filter odbijeno.')
  assert((await call('read_proposal', { project, id })).decision === rejected.decision, 'read_proposal does not return the decision.')
  await callFails('set_proposal_status', { project, id, status: 'urađeno' })
  await call('set_proposal_status', { project, id, status: 'predlog' })
  assert((await read()) === before, 'Reopening did not remove the Decision field.')
  await callFails('set_proposal_status', { project: '../topics/agenti', id, status: 'odobreno' })
  report('set_proposal_status', 'predlog -> odobreno -> predlog; odbijeno without a reason -> error; odbijeno with a reason -> Decision and hidden; odbijeno -> urađeno -> error; predlog -> same file')

  const tracked = listOf(await call('list_proposals', { status: 'odobreno' }), 'proposals').find((proposal) => isTrackedTicketUrl(ticketOf(proposal)))
  if (tracked !== undefined) {
    const message = await callFails('set_proposal_status', { project: String(tracked.project), id: String(tracked.id), status: 'urađeno' })
    assert(message.includes('follows the ticket'), 'A proposal with a ticket changed its status manually.')
    report('set_proposal_status', `${String(tracked.project)}/${String(tracked.id)} has a ticket -> error, the status follows the ticket`)
  }

  await checkProjects(call, callFails, libraryCopy, report)

  const hashBefore = await folderHash(libraryCopy)
  const sync = await call('sync_proposal_tickets', { dryRun: true })
  assert(typeof sync.checked === 'number' && Array.isArray(sync.changes) && Array.isArray(sync.errors), 'The sync has no report.')
  assert(sync.written === false && (await folderHash(libraryCopy)) === hashBefore, 'dryRun changed a file.')
  await callFails('sync_proposal_tickets', { project: 'nepoznat', dryRun: true })
  report('sync_proposal_tickets', `dryRun: checked ${String(sync.checked)}, changes ${sync.changes.length}, errors ${sync.errors.length}; files unchanged`)
}

async function main() {
  const realHashBefore = await folderHash(realDataRoot)
  const libraryCopy = await mkdtemp(path.join(tmpdir(), 'alexandria-mcp-'))
  const client = new Client({ name: 'alexandria-check', version: '1.0.0' })
  try {
    for (const folder of DATA_FOLDERS) await cp(path.join(realDataRoot, folder), path.join(libraryCopy, folder), { recursive: true })
    await cp(path.join(realDataRoot, PROJECTS_FILE), path.join(libraryCopy, PROJECTS_FILE)).catch(() => undefined)
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', path.join(uiRoot, 'mcp', 'server.ts')],
      cwd: uiRoot,
      env: { ...getDefaultEnvironment(), [DATA_DIR_ENV]: libraryCopy },
      stderr: 'inherit',
    })
    await client.connect(transport)
    await runChecks(client, libraryCopy)
  } finally {
    await client.close()
    await rm(libraryCopy, { recursive: true, force: true })
  }
  assert((await folderHash(realDataRoot)) === realHashBefore, 'The real proposal or project files were changed.')
  console.log('ok  the real proposal and project files did not change')
}

await main()
