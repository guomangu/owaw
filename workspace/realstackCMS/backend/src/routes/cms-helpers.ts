import { ApiError } from '../lib/errors.js'
import type { SiteStore } from '../cms/admin/site-store.js'

/** R\u00e9sout le siteId depuis le param :siteSlug (404 SITE_NOT_FOUND sinon). */
export async function siteIdOf(
  sites: SiteStore,
  c: { req: { param: (k: string) => string } }
): Promise<string> {
  const site = await sites.findBySlug(c.req.param('siteSlug'))
  if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
  return site.id
}
