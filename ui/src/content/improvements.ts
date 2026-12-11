import { buildImprovementProjects, type ImprovementProject, type Proposal } from './improvementModel'
import { configuredProjects } from './proposalProjects'
import { improvementSources } from './sources'

export * from './improvementModel'

export const improvementProjects: ImprovementProject[] = buildImprovementProjects(improvementSources, configuredProjects)

export const improvementProjectByKey = new Map(improvementProjects.map((project) => [project.key, project]))

export function proposalsCitingVideo(videoSlug: string): Proposal[] {
  return improvementProjects.flatMap((project) => project.proposals.filter((proposal) => proposal.videoSlugs.includes(videoSlug)))
}
