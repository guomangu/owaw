import { ApiError } from '../../lib/errors.js'

/** Transitions de workflow autorisées (draft -> in_review -> approved -> published -> archived). */
export const WORKFLOW_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ['in_review', 'review', 'published', 'archived'],
  review: ['in_review', 'draft', 'approved', 'published', 'archived'],
  in_review: ['draft', 'approved', 'published', 'archived'],
  approved: ['published', 'draft', 'archived'],
  scheduled: ['published', 'draft', 'archived'],
  published: ['archived', 'draft'],
  archived: ['draft'],
}

/** Vrai si la transition from -> to existe dans le workflow. */
export function canTransition(from: string, to: string): boolean {
  return (WORKFLOW_TRANSITIONS[from] ?? []).includes(to)
}

/** Scope RBAC requis pour la transition cible (relié au RBAC du chantier 6). */
export function scopeForTransition(to: string): string {
  if (to === 'published' || to === 'archived') return 'content:publish'
  if (to === 'in_review' || to === 'review' || to === 'approved') return 'content:review'
  return 'content:write'
}

/** Lève 409 WORKFLOW_INVALID si la transition n'est pas autorisée. */
export function assertTransition(from: string, to: string): void {
  if (!canTransition(from, to)) {
    throw new ApiError(409, 'WORKFLOW_INVALID', `Transition "${from}" -> "${to}" non autorisée.`)
  }
}
