import type { SeoSiteInfo } from './seo-meta.js'

/**
 * Génère un robots.txt par site : bloque /api/, /studio, /internal, /admin
 * et les environnements preview/staging ; déclare le sitemap.
 */
export function buildRobots(site: SeoSiteInfo, opts: { disallowPreview?: boolean } = {}): string {
  const base = site.domain ? `https://${site.domain}` : ''
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /studio', 'Disallow: /internal/', 'Disallow: /admin/']
  if (opts.disallowPreview || site.slug.includes('staging') || site.slug.includes('preview')) {
    lines.push('Disallow: /')
  }
  lines.push('', `Sitemap: ${base}/api/v1/render/${site.slug}/sitemap.xml`, '')
  return lines.join('\n')
}
