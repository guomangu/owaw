/** Matrice des transitions de workflow (miroir du backend cms/collaboration/workflow.ts). */
export const WORKFLOW_TRANSITIONS: Record<string, string[]> = {
  draft: ['in_review', 'review', 'published', 'archived'],
  review: ['in_review', 'draft', 'approved', 'published', 'archived'],
  in_review: ['draft', 'approved', 'published', 'archived'],
  approved: ['published', 'draft', 'archived'],
  scheduled: ['published', 'draft', 'archived'],
  published: ['archived', 'draft'],
  archived: ['draft'],
};

export const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  review: 'Revue',
  in_review: 'En revue',
  approved: 'Approuvé',
  scheduled: 'Programmé',
  published: 'Publié',
  archived: 'Archivé',
};

/** Transitions proposées depuis un statut donné. */
export function transitionsFrom(status: string): string[] {
  return WORKFLOW_TRANSITIONS[status] ?? [];
}
