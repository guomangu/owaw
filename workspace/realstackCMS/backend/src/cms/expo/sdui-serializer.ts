import type { RenderedPage } from '../pages/page-renderer.js'
import { dataComponentNodes, rsSourceOf, type SduiSourceContext } from './sdui-blocks.js'
import { richtextToSdui } from './sdui-richtext.js'
import type { PageBlock } from '../pages/page-repo.js'

export interface SduiNode {
  type: string
  props: Record<string, unknown>
  platforms?: string[]
  children?: SduiNode[]
}

const VIEW_COMPONENTS: Record<string, string> = {
  grid: 'ListView',
  list: 'ListView',
  map: 'MapView',
  table: 'DataTable',
  kanban: 'KanbanBoard',
  carousel: 'Carousel',
}

function platformsOf(block: PageBlock): string[] | undefined {
  const raw = (block as unknown as { platforms?: unknown }).platforms
  return Array.isArray(raw) ? (raw as string[]) : undefined
}

function visibleFor(platforms: string[] | undefined, target: string[]): boolean {
  return !platforms || platforms.length === 0 || platforms.some((p) => target.includes(p))
}

function blockToNode(block: PageBlock, rendered: RenderedPage, target: string[], sourceCtx?: SduiSourceContext): SduiNode | null {
  const platforms = platformsOf(block)
  if (!visibleFor(platforms, target)) return null
  if (block.type === 'view' && block.viewUid) {
    const view = rendered.views.find((v) => v.uid === block.viewUid)
    return {
      type: VIEW_COMPONENTS[view?.displayMode ?? 'grid'] ?? 'ListView',
      props: { viewUid: block.viewUid, title: block.title ?? view?.name ?? '', items: rendered.viewsData[block.viewUid]?.items ?? [] },
      ...(platforms ? { platforms } : {}),
    }
  }
  if (block.type === 'hero') {
    return { type: 'HeroCard', props: { title: block.title ?? '', text: block.text ?? '' }, ...(platforms ? { platforms } : {}) }
  }
  if (block.type === 'entity_detail') {
    const source = sourceCtx ? rsSourceOf(sourceCtx, '') : undefined
    return { type: 'DetailBlock', props: { entity: rendered.entity ?? null, entityUid: block.entityUid ?? null, ...(source ? { 'data-rs-source': source } : {}) }, ...(platforms ? { platforms } : {}) }
  }
  return { type: 'RichText', props: { text: block.text ?? '' }, ...(platforms ? { platforms } : {}) }
}

export interface SduiOptions {
  /** Mode preview authentifié (D10) : ajoute `data-rs-source` sur les nœuds éditables. */
  sourceMap?: boolean
}

/** Sérialise une page rendue en arbre déclaratif strict (SDUI) pour une cible Expo. */
export function toSdui(rendered: RenderedPage, targetPlatforms: string[] = ['ios', 'android'], opts: SduiOptions = {}): SduiNode {
  const sourceCtx: SduiSourceContext | undefined =
    opts.sourceMap && rendered.entity ? { entityUid: rendered.entity.entityUid, docId: rendered.entity.id, locale: rendered.entity.locale } : undefined
  const children = [
    ...(rendered.page?.blocks ?? [])
      .map((block) => blockToNode(block, rendered, targetPlatforms, sourceCtx))
      .filter((node): node is SduiNode => node !== null),
    ...(rendered.entity ? dataComponentNodes(rendered.entity.data, sourceCtx) : []),
    ...(rendered.entity ? Object.entries(rendered.entity.data ?? {}).map(([f, v]) => richtextToSdui(f, v, sourceCtx)).filter((n): n is SduiNode => !!n) : []),
  ]
  return {
    type: 'Screen',
    props: {
      title: rendered.page?.title ?? rendered.seo.title ?? rendered.site.name,
      path: rendered.path,
      seo: rendered.seo,
      siteSlug: rendered.site.slug,
      featureFlags: {},
    },
    children,
  }
}
