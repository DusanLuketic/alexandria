import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Connect, Plugin } from 'vite'
import { RequestError, assertJsonRequest, assertTrustedRequest, isRecord, readJsonBody, requestLanguage, sendError, sendJson } from './localEndpoint.ts'
import { PROPOSALS_FOLDER, TICKET_SYNC_COMMIT_MESSAGE, describeCommit, proposalFilePath, statusCommitMessage, type LibraryGit } from './librarySync.ts'
import { changeProposalStatus, resolveProjectFile } from './proposalStatusChange.ts'
import { PROPOSAL_STATUS_ENDPOINT, PROPOSAL_SYNC_ENDPOINT, isProposalStatus } from './src/content/proposalBlocks.ts'
import { serverMessagesFor, type ServerMessages } from './src/i18n/messages/server.ts'
import { syncProposalTickets, type SyncReport } from './ticketSync.ts'

async function changeStatus(proposalsFolder: string, request: IncomingMessage) {
  const language = requestLanguage(request)
  const messages = serverMessagesFor(language)
  assertJsonRequest(request)
  const body = await readJsonBody(request)
  if (!isRecord(body)) throw new RequestError(400, messages.request.invalidBody)
  const { project, proposalId, status, reason } = body
  if (!isProposalStatus(status)) throw new RequestError(400, messages.proposals.statusNotAllowed)
  if (typeof proposalId !== 'string' || proposalId === '') throw new RequestError(400, messages.proposals.proposalMissing)
  if (typeof project !== 'string') throw new RequestError(400, messages.proposals.invalidProject)
  if (reason !== undefined && typeof reason !== 'string') throw new RequestError(400, messages.proposals.reasonInvalid)
  return changeProposalStatus(proposalsFolder, { project, id: proposalId, status, reason: reason ?? '' }, { language })
}

async function syncTickets(dataRoot: string, request: IncomingMessage) {
  const language = requestLanguage(request)
  assertJsonRequest(request)
  const body = await readJsonBody(request)
  if (!isRecord(body)) throw new RequestError(400, serverMessagesFor(language).request.invalidBody)
  const { project } = body
  if (project === undefined) return syncProposalTickets(dataRoot, { language })
  await resolveProjectFile(path.join(dataRoot, 'improvements'), project, language)
  return syncProposalTickets(dataRoot, { projects: [String(project)], language })
}

function postOnly(handle: (request: IncomingMessage) => Promise<object>, fallbackMessage: (messages: ServerMessages) => string): Connect.NextHandleFunction {
  return (request: IncomingMessage, response: ServerResponse) => {
    const messages = serverMessagesFor(requestLanguage(request))
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST')
      sendJson(response, 405, { ok: false, message: messages.request.postOnly })
      return
    }
    void (async () => {
      try {
        assertTrustedRequest(request)
        sendJson(response, 200, { ok: true, ...(await handle(request)) })
      } catch (error) {
        sendError(response, error, fallbackMessage(messages))
      }
    })()
  }
}

export function proposalStatusEndpoint(dataRoot: string, library: LibraryGit): Plugin {
  const proposalsFolder = path.join(dataRoot, 'improvements')
  return {
    name: 'alexandria-proposal-status-endpoint',
    apply: 'serve',
    configureServer(server) {
      const logCommit = (message: string | null) => {
        if (message !== null) server.config.logger.warn(message, { timestamp: true })
      }
      const changeAndCommit = (request: IncomingMessage) =>
        library.exclusive(async () => {
          const outcome = await changeStatus(proposalsFolder, request)
          if (outcome.changed) logCommit(describeCommit(await library.commit([proposalFilePath(outcome.project)], statusCommitMessage(outcome))))
          return outcome
        })
      const syncAndCommit = (request: IncomingMessage) =>
        library.exclusive(async (): Promise<SyncReport> => {
          const report = await syncTickets(dataRoot, request)
          if (report.written) logCommit(describeCommit(await library.commit([PROPOSALS_FOLDER], TICKET_SYNC_COMMIT_MESSAGE)))
          return report
        })
      server.middlewares.use(
        PROPOSAL_STATUS_ENDPOINT,
        postOnly(
          changeAndCommit,
          (messages) => messages.proposals.saveFailed,
        ),
      )
      server.middlewares.use(
        PROPOSAL_SYNC_ENDPOINT,
        postOnly(
          syncAndCommit,
          (messages) => messages.proposals.syncFailed,
        ),
      )
    },
  }
}
