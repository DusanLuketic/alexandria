import { useSyncExternalStore } from 'react'
import type { Proposal } from './improvementModel'

const SEEN_KEY = 'alexandria-predlozi-vidjeni'
const KEPT_SEEN_IDS = 500

function readSeen(): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

let seen: readonly string[] = typeof window === 'undefined' ? [] : readSeen()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function seenKey(proposal: Pick<Proposal, 'projectKey' | 'id'>): string {
  return `${proposal.projectKey}:${proposal.id}`
}

export function localToday(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function markProposalSeen(proposal: Pick<Proposal, 'projectKey' | 'id'>) {
  const key = seenKey(proposal)
  if (seen.includes(key)) return
  seen = [...seen, key].slice(-KEPT_SEEN_IDS)
  for (const listener of listeners) listener()
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  } catch {
    return
  }
}

export function useIsNewProposal(proposal: Pick<Proposal, 'projectKey' | 'id' | 'createdDate'>): boolean {
  const seenIds = useSyncExternalStore(
    subscribe,
    () => seen,
    () => seen,
  )
  return proposal.createdDate === localToday() && !seenIds.includes(seenKey(proposal))
}
