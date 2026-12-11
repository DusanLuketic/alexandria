import { Badge } from '@/components/ui/badge'
import type { Proposal } from '@/content/improvements'
import { m } from '@/i18n'
import { BENEFIT_LABELS, COST_LABELS, STATUS_LABELS, followsTicket, statusVariant } from './proposalLabels'

export function StatusBadge({ proposal }: { proposal: Proposal }) {
  if (!proposal.status) {
    return (
      <Badge variant="outline" title={m.proposals.statusUnrecognized}>
        {m.proposals.statusRaw(proposal.statusRaw)}
      </Badge>
    )
  }
  return (
    <Badge variant={statusVariant(proposal.status)} title={followsTicket(proposal) ? m.proposals.followsTicket(proposal.ticket?.id ?? '') : undefined}>
      {STATUS_LABELS[proposal.status]}
    </Badge>
  )
}

export function BenefitBadge({ proposal }: { proposal: Proposal }) {
  if (proposal.benefit) return <Badge variant="outline">{BENEFIT_LABELS[proposal.benefit]}</Badge>
  return (
    <Badge variant="outline" title={m.proposals.benefitUnrecognized}>
      {m.proposals.benefitRaw(proposal.benefitRaw)}
    </Badge>
  )
}

export function CostBadge({ proposal }: { proposal: Proposal }) {
  if (proposal.cost) return <Badge variant="outline">{COST_LABELS[proposal.cost]}</Badge>
  return (
    <Badge variant="outline" title={m.proposals.costUnrecognized}>
      {m.proposals.costRaw(proposal.costRaw)}
    </Badge>
  )
}
