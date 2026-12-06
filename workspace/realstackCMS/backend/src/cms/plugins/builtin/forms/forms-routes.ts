import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../../../../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../../../auth/authorizer.js'
import type { SiteStore } from '../../../admin/site-store.js'
import type { EventBus } from '../../../events/event-bus.js'
import type { FormStore } from './forms-store.js'
import { submitForm, type FormsServiceDeps } from './forms-service.js'

const FormInputSchema = z.object({
  uid: z.string().trim().min(2).max(80),
  name: z.string().trim().min(1).max(120),
  entityUid: z.string().trim().max(80).nullable().optional(),
  fields: z.array(z.object({ name: z.string().min(1).max(80), label: z.string().max(120), type: z.string().max(40), required: z.boolean().optional() })).max(50).default([]),
  honeypot: z.string().max(80).optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
})

const SubmissionBodySchema = z.object({ data: z.record(z.string(), z.unknown()).default({}) })

export interface FormsRouterDeps extends FormsServiceDeps {
  sites: SiteStore
  authorizer?: Authorizer
}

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
    const result = await submitForm(deps, { siteId: site.id, formUid: c.req.param('formUid'), data: body.data, ip })
    if (result.status === 'invalid') return c.json({ ok: false, errors: result.errors }, 400)
    return c.json({ ok: true, id: result.submission?.id, status: result.status }, 201)
  })

  router.get('/api/v1/admin/sites/:siteSlug/forms', async (c) => {
    await auth.authorize(c, 'site:read')
    const site = await siteOf(c)
    return c.json({ items: await deps.store.listForms(site.id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/forms', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c)
    const form = await deps.store.upsertForm({ ...FormInputSchema.parse(await c.req.json()), siteId: site.id })
    return c.json(form, 201)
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
    return c.json({ items: await deps.store.listSubmissions(site.id, form.id, Number(c.req.query('limit') ?? 100)) })
  })

  router.delete('/api/v1/admin/sites/:siteSlug/submissions/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOf(c)
    if (!(await deps.store.deleteSubmission(c.req.param('id')))) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Soumission introuvable.')
    return c.json({ deleted: true, siteId: site.id })
  })

  return router
}
