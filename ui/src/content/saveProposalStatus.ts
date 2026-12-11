import { localRequestHeaders, m } from '@/i18n'
import { PROPOSAL_STATUS_ENDPOINT, PROPOSAL_SYNC_ENDPOINT, type ProposalStatus } from './proposalBlocks'

export interface TicketSyncSummary {
  checked: number
  changed: number
  errors: number
}

async function postJson(endpoint: string, body: object, fallbackMessage: string): Promise<Record<string, unknown>> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...localRequestHeaders() },
    body: JSON.stringify(body),
  })
  const result: unknown = await response.json().catch(() => null)
  const record = typeof result === 'object' && result !== null ? (result as Record<string, unknown>) : {}
  if (!response.ok) throw new Error(typeof record.message === 'string' && record.message !== '' ? record.message : fallbackMessage)
  return record
}

export async function saveProposalStatus(project: string, proposalId: string, status: ProposalStatus, reason = ''): Promise<void> {
  await postJson(PROPOSAL_STATUS_ENDPOINT, { project, proposalId, status, reason }, m.components.statusNotSaved)
}

export async function syncProposalTickets(): Promise<TicketSyncSummary> {
  const result = await postJson(PROPOSAL_SYNC_ENDPOINT, {}, m.components.ticketSyncFailed)
  const length = (value: unknown) => (Array.isArray(value) ? value.length : 0)
  return { checked: Number(result.checked ?? 0), changed: length(result.changes), errors: length(result.errors) }
}
