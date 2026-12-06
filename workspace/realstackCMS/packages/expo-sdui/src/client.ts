import type { SduiNode } from './types.js'

export interface SduiClientOptions {
  baseUrl: string
  /** Token de preview (x-preview-token) ou bearer session pour sourceMap=1. */
  previewToken?: string
  token?: string
  fetchImpl?: typeof fetch
}

/** Client SDUI : récupère l'arbre déclaratif d'une page (`target=expo`). */
export function createSduiClient(opts: SduiClientOptions) {
  const base = opts.baseUrl.replace(/\/$/, '')
  const call = opts.fetchImpl ?? globalThis.fetch
  return {
    /** GET /api/v1/render/:site/resolve?path=..&target=expo&platforms=..&sourceMap=1 */
    async getPage(siteSlug: string, path: string, opts2: { platforms?: string[]; sourceMap?: boolean; locale?: string } = {}): Promise<SduiNode> {
      const params = new URLSearchParams({ path, target: 'expo' })
      if (opts2.platforms?.length) params.set('platforms', opts2.platforms.join(','))
      if (opts2.sourceMap) params.set('sourceMap', '1')
      if (opts2.locale) params.set('locale', opts2.locale)
      const headers: Record<string, string> = { accept: 'application/json' }
      if (opts.previewToken) headers['x-preview-token'] = opts.previewToken
      if (opts.token) headers.authorization = `Bearer ${opts.token}`
      const res = await call(`${base}/api/v1/render/${encodeURIComponent(siteSlug)}/resolve?${params.toString()}`, { headers })
      if (!res.ok) {
        const err = new Error(`SDUI HTTP ${res.status} pour ${siteSlug}${path}`) as Error & { status?: number }
        err.status = res.status
        throw err
      }
      return (await res.json()) as SduiNode
    },
  }
}
