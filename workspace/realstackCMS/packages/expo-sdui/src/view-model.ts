import type { SduiNode } from './types.js'
import { RS_SOURCE_ATTR, parseRsSource, type RsSource } from './visual-edit.js'

export interface ViewModel {
  type: string
  props: Record<string, unknown>
  source: RsSource | null
  children: ViewModel[]
}

/** Filtre les nœuds selon les plateformes cibles (comme le serializer backend). */
export function visibleFor(platforms: string[] | undefined, target: string[]): boolean {
  return !platforms || platforms.length === 0 || platforms.some((p) => target.includes(p))
}

/** Convertit un arbre SDUI en view-model : filtre plateformes + extrait la source d'édition (D10). */
export function toViewModel(node: SduiNode, targetPlatforms: string[] = ['ios', 'android']): ViewModel | null {
  if (!visibleFor(node.platforms, targetPlatforms)) return null
  const rawSource = node.props[RS_SOURCE_ATTR]
  return {
    type: node.type,
    props: node.props,
    source: typeof rawSource === 'string' ? parseRsSource(rawSource) : null,
    children: (node.children ?? [])
      .map((child) => toViewModel(child, targetPlatforms))
      .filter((child): child is ViewModel => child !== null),
  }
}

/** Collecte toutes les sources éditables d'un arbre (visual editing). */
export function collectSources(node: SduiNode | ViewModel, acc: RsSource[] = []): RsSource[] {
  const raw = 'props' in node ? node.props[RS_SOURCE_ATTR] : undefined
  const source = typeof raw === 'string' ? parseRsSource(raw) : ('source' in node ? node.source : null)
  if (source) acc.push(source)
  const children = 'children' in node ? (node.children ?? []) : []
  for (const child of children) collectSources(child as SduiNode, acc)
  return acc
}
