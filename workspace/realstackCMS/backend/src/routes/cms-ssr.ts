import { Hono, type Context } from 'hono'
import { ApiError } from '../lib/errors.js'
import { hashKey, type TagCache } from '../cms/cache/tag-cache.js'
import { localePrefixPath, resolveRequestLocale, splitLocalePrefix } from '../cms/i18n/locale-service.js'
import { resolveChain } from '../cms/seo/redirect-service.js'
import { renderNotFoundHtml, renderPageHtml } from '../cms/pages/ssr-html.js'
import type { RenderRouterDeps } from './cms-render.js'
import { resolvePath } from '../cms/pages/page-renderer.js'

export interface SsrRouterDeps extends RenderRouterDeps {
  tagCache?: TagCache
  cacheTtlSec?: number
  appScripts?: string[]
}

const HTML_HEADERS = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' }

/** Sert le HTML SSR d'une page publique /s/:siteSlug/* avec cache ISR (tag-cache) + ETag/304 + redirections. */
export function createSsrRouter(deps: SsrRouterDeps): Hono {
  const router = new Hono()

  async function serve(c: Context, siteSlug: string, rawPath: string) {
    const site = await deps.sites.findBySlug(siteSlug)
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const { locale: prefixLocale, restPath } = splitLocalePrefix(site, rawPath)
    const locale = resolveRequestLocale(site, prefixLocale)
    const effectivePath = prefixLocale ? restPath : rawPath
    const loc = (target: string) => `/s/${siteSlug}${prefixLocale ? localePrefixPath(locale, target) : target === '/' ? '' : target}`
    if (deps.redirects) {
      const resolved = await resolveChain(deps.redirects, site.id, effectivePath)
      if (resolved) {
        if (resolved.statusCode === 410) return c.body('Gone', 410)
        return c.body(null, resolved.statusCode as never, { Location: loc(resolved.target) })
      }
    }
    const key = hashKey('ssr-html', site.id, locale, effectivePath)
    const cached = deps.tagCache ? await deps.tagCache.get<{ html: string; etag: string; status: number }>(key) : null
    if (cached) {
      if (c.req.header('if-none-match') === cached.etag) return c.body(null, 304, HTML_HEADERS)
      return c.body(cached.html, cached.status as never, { ...HTML_HEADERS, etag: cached.etag })
    }
    const rendered = await resolvePath(deps, siteSlug, effectivePath, locale)
    if ('redirect' in rendered) return c.body(null, rendered.redirect.httpCode as never, { Location: loc(rendered.redirect.targetPath) })
    const status = rendered.page ? 200 : 404
    const payload = { site: site.slug, path: effectivePath, locale, page: rendered.page, entity: rendered.entity, viewsData: rendered.viewsData }
    const html = rendered.page
      ? renderPageHtml({ rendered, locale, payload, appScripts: deps.appScripts })
      : renderNotFoundHtml(rendered, locale)
    if (deps.tagCache) {
      const tags = [`site:${site.id}`]
      if (rendered.page) tags.push(`page:${rendered.page.id}`)
      if (rendered.entity) tags.push(`doc:${rendered.entity.id}`)
      await deps.tagCache.set(key, { html, etag: rendered.etag, status }, { ttlSec: deps.cacheTtlSec ?? 300, tags })
    }
    if (c.req.header('if-none-match') === rendered.etag) return c.body(null, 304, HTML_HEADERS)
    return c.body(html, status as never, { ...HTML_HEADERS, etag: rendered.etag })
  }

  const handler = async (c: Context) => serve(c, c.req.param('siteSlug') as string, c.req.path.replace(/^\/s\/[^/]+/, '') || '/')
  router.get('/s/:siteSlug', handler)
  router.get('/s/:siteSlug/*', handler)
  return router
}
