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
      return normalizeCanvasResult(await res.json())
    },
    async getSingle(siteSlug: string, entityUid: string, opts2: Record<string, string> = {}): Promise<unknown> {
      const params = new URLSearchParams(opts2)
      const url = `${base}/api/v1/cms/${encodeURIComponent(siteSlug)}/single/${encodeURIComponent(entityUid)}`
      return request(`${url}${params.size ? `?${params}` : ''}`)
    },
    async queryCollection(siteSlug: string, entityUid: string, query: Record<string, string> = {}): Promise<unknown> {
      const params = new URLSearchParams(query)
      return request(`${base}/api/v1/cms/${encodeURIComponent(siteSlug)}/${encodeURIComponent(entityUid)}?${params}`)
    },
  }
  async function request(url: string): Promise<unknown> {
    const headers: Record<string, string> = { accept: 'application/json' }
    if (opts.previewToken) headers['x-preview-token'] = opts.previewToken
    if (opts.token) headers.authorization = `Bearer ${opts.token}`
    const res = await call(url, { headers })
    if (!res.ok) throw Object.assign(new Error(`SDUI HTTP ${res.status}`), { status: res.status })
    return res.json()
  }
}

export function normalizeCanvasResult(result: unknown): SduiNode {
  if (!result || typeof result !== 'object') throw new Error('Invalid Canvas render response')
  const data = result as Record<string, unknown>
  const tree = data.resolvedTree ?? data.tree ?? result
  const root = Array.isArray(tree) ? { type: 'Screen', props: {}, children: tree } : normalizeCanvasNode(tree)
  if (!root) throw new Error('Canvas response has no resolvedTree')
  return { ...root, ...(data.globalRegions ? { globalRegions: normalizeRegions(data.globalRegions) } : {}) }
}
function normalizeRegions(value: unknown): SduiNode['globalRegions'] {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(Object.entries(value).map(([name, nodes]) => {
    const list = Array.isArray(nodes) ? nodes.flatMap((item) => Array.isArray(item) ? item : [item]) : [nodes]
    return [name, list.map(normalizeCanvasNode).filter((node): node is SduiNode => !!node)]
  }))
}
const BUILTIN_ALIASES: Record<string, string> = {
  'ui.horizontal_carousel': 'HorizontalCarousel', 'core.visual_query': 'VisualQueryList', 'ui.content_card': 'ContentCard',
  'ui.hero_banner': 'HeroBanner', 'ui.grid_container': 'Grid', 'ui.stack_container': 'Stack', 'ui.heading_text': 'HeadingText',
  'ui.cta_button': 'CtaButton', 'ui.rich_text': 'RichText', 'ui.media_banner': 'MediaBanner', 'ui.badge_chip': 'BadgeChip',
}
function normalizeCanvasNode(value: unknown): SduiNode | null {
  if (!value || typeof value !== 'object') return null
  const node = value as Record<string, unknown>
  const type = node.type ?? node.component ?? node.name
  if (typeof type !== 'string') return null
  const rawProps = node.resolvedProps ?? node.props
  const props = (rawProps && typeof rawProps === 'object' ? rawProps : {}) as Record<string, unknown>
  if (node.loopItems !== undefined && props.loopItems === undefined) props.loopItems = node.loopItems
  let rawChildren = Array.isArray(node.children) ? node.children : []
  if (!rawChildren.length && node.slots && typeof node.slots === 'object') {
    const items = (node.slots as Record<string, unknown>).items
    rawChildren = Array.isArray(items) ? items : items == null ? [] : [items]
  }
  const children = rawChildren.map(normalizeCanvasNode).filter((child): child is SduiNode => !!child)
  return { type: BUILTIN_ALIASES[type] ?? type, props, children }
}
