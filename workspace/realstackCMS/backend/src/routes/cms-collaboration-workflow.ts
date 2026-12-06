import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { AuditStore } from '../cms/auth/audit-service.js'
import type { createDocumentService } from '../cms/documents/document-service.js'
import type { DocumentStore } from '../cms/documents/document-store.types.js'
import { scopeForTransition } from '../cms/collaboration/workflow.js'
import { diffData } from '../cms/collaboration/revision-diff.js'

const TransitionSchema = z.object({ to: z.string().max(20) })
const RestoreSchema = z.object({ fields: z.array(z.string().max(100)).max(500).optional() })

export interface CollabWorkflowDeps {
  sites: SiteStore
  service: ReturnType<typeof createDocumentService>
  docStore: DocumentStore
  audit?: AuditStore
  authorizer?: Authorizer
}

async function siteAndDoc(deps: CollabWorkflowDeps, c: Context) {
  const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  const api = deps.service.documents(site.id, c.req.param('entityUid') as string)
  const doc = await api.findOne(c.req.param('docId') as string, { status: 'all' })
  if (!doc) throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document introuvable.')
  return { site, api, doc }
}

/** Workflow d'approbation (transition RBAC + audit) et diff/restauration de révisions. */
export function createCollaborationWorkflowRouter(deps: CollabWorkflowDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.post('/api/v1/cms/:siteSlug/:entityUid/:docId/transition', async (c) => {
    const body = TransitionSchema.parse(await c.req.json().catch(() => ({})))
    const actor = await auth.authorize(c, scopeForTransition(body.to))
    const { site, api, doc } = await siteAndDoc(deps, c)
    const updated = await api.transition(doc.id, body.to, actor)
    await deps.audit?.log({ siteId: site.id, actorType: actor.type, actorId: actor.id, action: 'document.transition', resourceType: 'document', resourceId: doc.id, diffSummary: { from: doc.status, to: body.to } })
    return c.json(updated)
  })

  router.get('/api/v1/cms/:siteSlug/:entityUid/:docId/revisions/:revA/diff/:revB', async (c) => {
    await auth.authorize(c, 'content:read')
    const { doc } = await siteAndDoc(deps, c)
    const revA = await deps.docStore.findRevision(doc.id, Number(c.req.param('revA')))
    const revB = await deps.docStore.findRevision(doc.id, Number(c.req.param('revB')))
    if (!revA || !revB) throw new ApiError(404, 'REVISION_NOT_FOUND', 'Révision introuvable.')
    const fields = diffData(revA.data, revB.data)
    return c.json({ docId: doc.id, revA: revA.version, revB: revB.version, changed: fields.filter((f) => f.changed).length, fields })
  })

  router.post('/api/v1/cms/:siteSlug/:entityUid/:docId/revisions/:rev/restore', async (c) => {
    const actor = await auth.authorize(c, 'content:write')
    const body = RestoreSchema.parse(await c.req.json().catch(() => ({})))
    const { api, doc } = await siteAndDoc(deps, c)
    const rev = await deps.docStore.findRevision(doc.id, Number(c.req.param('rev')))
    if (!rev) throw new ApiError(404, 'REVISION_NOT_FOUND', 'Révision introuvable.')
    const data = body.fields ? Object.fromEntries(body.fields.filter((f) => f in rev.data).map((f) => [f, rev.data[f]])) : rev.data
    return c.json(await api.update(doc.id, { data }, actor))
  })

  return router
}
