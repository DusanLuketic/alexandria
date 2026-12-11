import { ArrowRightIcon, ExternalLinkIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Markdown } from '@/components/markdown/Markdown'
import { improvementProjectByKey, type Proposal } from '@/content/improvements'
import { markProposalSeen, useIsNewProposal } from '@/content/seenProposals'
import { m } from '@/i18n'
import { improvementsPath } from '@/app/paths'
import { BenefitBadge, CostBadge, StatusBadge } from '@/proposals/ProposalBadges'

function TicketLink({ proposal }: { proposal: Proposal }) {
  if (!proposal.ticket) return null
  const { id, url } = proposal.ticket
  if (!url) return <span className="text-sm font-medium">{m.proposals.ticket(id)}</span>
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium underline decoration-primary/50 decoration-1 underline-offset-4"
    >
      {m.proposals.ticket(id)}
      <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{m.proposals.opensInNewTab}</span>
    </a>
  )
}

function VideoProposalCard({ proposal }: { proposal: Proposal }) {
  const isNew = useIsNewProposal(proposal)
  const project = improvementProjectByKey.get(proposal.projectKey)
  const proposalPath = improvementsPath(proposal.projectKey, proposal.id)
  return (
    <li onClickCapture={isNew ? () => markProposalSeen(proposal) : undefined} className="rounded-xl border px-5 py-6 sm:px-7">
      <div className="flex flex-wrap items-center gap-2" aria-label={m.video.proposalProperties}>
        {isNew ? <Badge title={m.proposals.newBadgeTitle}>{m.proposals.newBadge}</Badge> : null}
        <Badge variant="secondary">{project?.title ?? proposal.projectKey}</Badge>
        <StatusBadge proposal={proposal} />
        <BenefitBadge proposal={proposal} />
        <CostBadge proposal={proposal} />
      </div>
      <h3 className="mt-3 font-heading text-[1.3rem] leading-snug font-semibold tracking-[-0.01em] text-balance">
        <Link to={proposalPath} className="decoration-primary/50 decoration-1 underline-offset-4 hover:underline">
          {proposal.title}
        </Link>
      </h3>
      {proposal.benefit && proposal.benefitReason ? (
        <p className="mt-2 max-w-[62ch] font-serif text-[1.02rem] leading-relaxed text-muted-foreground">{proposal.benefitReason}</p>
      ) : null}
      {proposal.proposal ? (
        <section className="mt-4 flex flex-col gap-1.5">
          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{m.video.proposalsHeading}</h4>
          <Markdown markdown={proposal.proposal} basePath={project?.path ?? `improvements/${proposal.projectKey}.md`} className="text-[0.98rem]" />
        </section>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link
          to={proposalPath}
          className="inline-flex items-center gap-1 text-sm font-medium underline decoration-primary/50 decoration-1 underline-offset-4"
        >
          {m.video.proposalsFullLink}
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
        <TicketLink proposal={proposal} />
      </div>
    </li>
  )
}

export function VideoProposals({ proposals }: { proposals: readonly Proposal[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {m.video.proposalsIntro(m.common.counts.proposals(proposals.length))}
      </p>
      <ol className="flex flex-col gap-6">
        {proposals.map((proposal) => (
          <VideoProposalCard key={`${proposal.projectKey}:${proposal.id}`} proposal={proposal} />
        ))}
      </ol>
    </div>
  )
}
