import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../../../../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../../../auth/authorizer.js'
import type { SiteStore } from '../../../admin/site-store.js'
import type { EventBus } from '../../../events/event-bus.js'
import type { FormStore } from './forms-store.js'
import { submitForm, type FormsServiceDeps } from './forms-service.js'
import { registerFormEditRoutes } from './forms-edit-routes.js'
import type { EndUserStore } from '../../../auth/end-user-store.js'
import { resolveFormCaller } from './forms-caller.js'
import { registerFormsPublicRoutes } from './forms-public-routes.js'
import { registerFormsExportRoute } from './forms-export-routes.js'; import { registerFormsSchemaIo } from './forms-schema-io.js'
import { registerFormsStatsRoute } from './forms-stats-routes.js'; import { registerGlobalSubmissionsRoute } from './forms-global-submissions.js'; import { registerFormsReorderRoute } from './forms-reorder-routes.js'
const FormInputSchema = z.object({
  uid: z.string().trim().min(2).max(80),
  name: z.string().trim().min(1).max(120),
  entityUid: z.string().trim().max(80).nullable().optional(),
  fields: z.array(z.object({ name: z.string().min(1).max(80), label: z.string().max(120), type: z.enum(['text','textarea','number','email','date','select','checkbox','repeater','computed']), required: z.boolean().optional(), formula: z.string().optional(), options: z.array(z.unknown()).optional(), subFields: z.array(z.any()).optional(), minItems: z.number().optional(), maxItems: z.number().optional(), showIf: z.any().optional(), requiredIf: z.any().optional(), stepId: z.string().optional() })).max(50).default([]),
  honeypot: z.string().max(80).optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  steps: z.array(z.unknown()).optional(), contentMapping: z.unknown().optional(), accessPolicy: z.unknown().optional(), moderationEnabled: z.boolean().optional(),
})
const SubmissionBodySchema = z.object({ data: z.record(z.string(), z.unknown()).default({}), draft: z.boolean().optional() })
export interface FormsRouterDeps extends FormsServiceDeps { sites: SiteStore; authorizer?: Authorizer; endUserSecret?: string; endUsers?: EndUserStore }
/** Routes du plugin forms : soumission publique + CRUD admin formulaires/soumissions. */
export function createFormsRouter(deps: FormsRouterDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const siteOf = async (c: { req: { param: (k: string) => string } }) => {
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site
  }
  router.post('/api/v1/forms/:siteSlug/:formUid/submissions', async (c) => {
    const site = await siteOf(c)
    const body = SubmissionBodySchema.parse(await c.req.json().catch(() => ({})))
    const ip = (c.req.header('x-forwarded-for') ?? '').split(',')[0]?.trim() || null
    const caller = await resolveFormCaller(c, site.id, auth, deps.endUserSecret, deps.endUsers)
    const result = await submitForm(deps, { siteId: site.id, formUid: c.req.param('formUid'), data: body.data, draft: body.draft, ...caller, ip })
    if (result.status === 'invalid') return c.json({ ok: false, errors: result.errors }, 400)
    const submission = result.submission
    return c.json({ ok: true, id: submission?.id, status: result.status, moderationStatus: submission?.moderationStatus, computed: submission?.computed ?? {}, targetDocumentId: submission?.targetDocumentId ?? null, ...(result.editToken ? { editToken: result.editToken } : {}) }, 201)
  })
  registerFormsPublicRoutes(router, deps); registerFormsSchemaIo(router, { store: deps.store, parse: (value) => FormInputSchema.parse(value) as Record<string, unknown> }, auth, siteOf)
  router.get('/api/v1/admin/sites/:siteSlug/forms', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOf(c)
    return c.json({ items: await deps.store.listForms(site.id) })
  })
  router.get('/api/v1/admin/sites/:siteSlug/forms/:uid', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOf(c), form = await deps.store.findFormByUid(site.id, c.req.param('uid'))
    if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
    return c.json(form)
  })
  router.post('/api/v1/admin/sites/:siteSlug/forms', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c)
    const form = await deps.store.upsertForm({ ...FormInputSchema.parse(await c.req.json()), siteId: site.id })
    return c.json(form, 201)
  })
  router.patch('/api/v1/admin/sites/:siteSlug/forms/:uid', async (c) => {
    await auth.authorize(c, 'site:write'); const site = await siteOf(c), uid = c.req.param('uid')
    const old = await deps.store.findFormByUid(site.id, uid)
    if (!old) throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
    const patch = FormInputSchema.partial().parse(await c.req.json())
    return c.json(await deps.store.upsertForm({ ...old, ...patch, uid, siteId: site.id }))
  })
  router.post('/api/v1/admin/sites/:siteSlug/forms/:uid/duplicate', async (c) => {
    await auth.authorize(c, 'site:write'); const site = await siteOf(c), old = await deps.store.findFormByUid(site.id, c.req.param('uid'))
    if (!old) throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
    const body = await c.req.json().catch(() => ({})) as { uid?: string; name?: string }
    return c.json(await deps.store.upsertForm({ ...old, uid: body.uid ?? `${old.uid}-copie`, name: body.name ?? `${old.name} (copie)`, siteId: site.id }), 201)
  })
  router.delete('/api/v1/admin/sites/:siteSlug/forms/:uid', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c)
    if (!(await deps.store.deleteForm(site.id, c.req.param('uid')))) throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
    return c.json({ deleted: true })
  })
  router.get('/api/v1/admin/sites/:siteSlug/forms/:uid/submissions', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOf(c)
    const form = await deps.store.findFormByUid(site.id, c.req.param('uid'))
    if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
    const items = await deps.store.listSubmissions(site.id, form.id, Number(c.req.query('limit') ?? 100))
    const moderationStatus = c.req.query('moderationStatus')
    return c.json({ items: moderationStatus ? items.filter((item) => item.moderationStatus === moderationStatus) : items })
  })
  registerFormsExportRoute(router, deps, auth, siteOf); registerFormsStatsRoute(router, deps, auth, siteOf); registerGlobalSubmissionsRoute(router, deps, auth, siteOf); registerFormsReorderRoute(router, deps, auth, siteOf)
  router.delete('/api/v1/admin/sites/:siteSlug/submissions/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c)
    const submission = await deps.store.findSubmissionById(c.req.param('id'))
    if (!submission || submission.siteId !== site.id) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Soumission introuvable.')
    if (!(await deps.store.deleteSubmission(c.req.param('id')))) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Soumission introuvable.'); return c.json({ deleted: true, siteId: site.id })
  })
  registerFormEditRoutes(router, deps, auth); return router
}
