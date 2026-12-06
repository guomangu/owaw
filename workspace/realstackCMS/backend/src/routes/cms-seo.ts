import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import { REDIRECT_STATUSES, type RedirectStore } from '../cms/seo/redirect-store.js'
import { normalizeRedirectPath, resolveChain, validateRedirectInput } from '../cms/seo/redirect-service.js'
import { buildRobots } from '../cms/seo/robots.js'

const RedirectInputSchema = z.object({
  sourcePath: z.string().min(1).max(500),
  targetPath: z.string().min(1).max(500),
  statusCode: z.number().int(),
  isRegex: z.boolean().optional(),
})

export interface SeoDeps {
  sites: SiteStore
  redirects: RedirectStore
  authorizer?: Authorizer
}

async function siteOr404(deps: SeoDeps, c: Context) {
  const site = await deps.sites.findBySlug(c.req.param('siteSlug') as string)
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site
}

/** SEO & redirections : CRUD admin (301/302/307/308/410, wildcard/regex), robots.txt public, résolution de chaîne. */
export function createSeoRouter(deps: SeoDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.get('/api/v1/admin/sites/:siteSlug/redirects', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(deps, c)
    return c.json({ items: await deps.redirects.listBySite(site.id) })
  })

  router.post('/api/v1/admin/sites/:siteSlug/redirects', async (c) => {
    await auth.authorize(c, 'site:write')
    const site = await siteOr404(deps, c)
    const input = RedirectInputSchema.parse(await c.req.json().catch(() => ({})))
    validateRedirectInput(input)
    const created = await deps.redirects.create(site.id, {
      ...input,
      sourcePath: normalizeRedirectPath(input.sourcePath),
      targetPath: normalizeRedirectPath(input.targetPath),
    })
    return c.json(created, 201)
  })

  router.patch('/api/v1/admin/sites/:siteSlug/redirects/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    const input = RedirectInputSchema.partial().parse(await c.req.json().catch(() => ({})))
    const patch = { ...input }
    if (patch.sourcePath !== undefined) patch.sourcePath = normalizeRedirectPath(patch.sourcePath)
    if (patch.targetPath !== undefined) patch.targetPath = normalizeRedirectPath(patch.targetPath)
    if (Object.keys(input).length > 0) validateRedirectInput({ sourcePath: patch.sourcePath ?? '/', targetPath: patch.targetPath ?? '/', statusCode: patch.statusCode ?? 301, isRegex: patch.isRegex })
    const updated = await deps.redirects.update(c.req.param('id') as string, patch)
    return c.json(updated)
  })

  router.delete('/api/v1/admin/sites/:siteSlug/redirects/:id', async (c) => {
    await auth.authorize(c, 'site:write')
    await deps.redirects.delete(c.req.param('id') as string)
    return c.json({ deleted: true })
  })

  router.get('/api/v1/seo/:siteSlug/robots.txt', async (c) => {
    const site = await siteOr404(deps, c)
    return c.body(buildRobots({ domain: site.domain, defaultLocale: site.defaultLocale, locales: site.locales, slug: site.slug }), 200, {
      'content-type': 'text/plain; charset=utf-8',
    })
  })

  router.get('/api/v1/seo/:siteSlug/redirect', async (c) => {
    const site = await siteOr404(deps, c)
    const resolved = await resolveChain(deps.redirects, site.id, c.req.query('path') ?? '/')
    if (!resolved) return c.json({ redirect: null })
    if (resolved.statusCode === 410) return c.body('Gone', 410)
    return c.json({ redirect: { statusCode: resolved.statusCode, target: resolved.target, hops: resolved.hops } }, 200, { Location: resolved.target })
  })

  return router
}
