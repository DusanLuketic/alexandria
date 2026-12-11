import type { Proposal, ProposalStatus } from '@/content/improvements'
import { isTrackedTicketUrl } from '@/content/proposalBlocks'
import { m } from '@/i18n'

export const BENEFIT_LABELS = m.proposals.benefit
export const COST_LABELS = m.proposals.cost
export const STATUS_LABELS = m.proposals.status

export function statusVariant(status: ProposalStatus | null): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'odobreno' || status === 'urađeno') return 'default'
  if (status === 'odbijeno') return 'destructive'
  if (status === 'predlog') return 'secondary'
  return 'outline'
}

export function followsTicket(proposal: Proposal): boolean {
  return isTrackedTicketUrl(proposal.ticket?.url)
}
