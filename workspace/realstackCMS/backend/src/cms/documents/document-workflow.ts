import type { MutationCtx } from './document-mutation-helpers.js'
import type { DocumentRow } from './document-store.types.js'
import type { ActorContext, DocumentEnvelope } from './document.types.js'
import { assertTransition } from '../collaboration/workflow.js'

/** Transition de workflow (draft -> in_review -> approved -> published -> archived) + révision + événement. */
export async function transitionDocument(ctx: MutationCtx, id: string, to: string, actor: ActorContext): Promise<DocumentEnvelope> {
  const { deps, mustRow, writeRevision, invalidate, envelopeFor } = ctx
  const row = await mustRow(id)
  assertTransition(row.status, to)
  const now = new Date()
  const patch: Partial<DocumentRow> = {
    status: to,
    version: row.version + 1,
    ...(to === 'published' ? { publishedAt: now, scheduledAt: null } : {}),
    ...(to === 'draft' ? { publishedAt: null } : {}),
  }
  const updated = (await deps.store.updateDocument(row.id, patch)) ?? row
  await writeRevision({ ...updated, version: patch.version ?? updated.version }, 'transition', actor)
  await invalidate()
  await deps.events?.emit({ type: 'document.transitioned', siteId: ctx.siteId, documentId: row.id, entityUid: ctx.entityUid, payload: { from: row.status, to } })
  return envelopeFor(updated)
}
