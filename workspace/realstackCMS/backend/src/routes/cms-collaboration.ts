import { Hono } from 'hono'
import { createCollaborationLocksRouter, type CollabLockDeps } from './cms-collaboration-locks.js'
import { createCollaborationWorkflowRouter, type CollabWorkflowDeps } from './cms-collaboration-workflow.js'

export interface CollaborationDeps extends CollabLockDeps, CollabWorkflowDeps {}

/** Collaboration éditoriale : verrous/présence + workflow + diff de révisions. */
export function createCollaborationRouter(deps: CollaborationDeps): Hono {
  const router = new Hono()
  router.route('/', createCollaborationLocksRouter(deps))
  router.route('/', createCollaborationWorkflowRouter(deps))
  return router
}
