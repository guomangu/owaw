import type { ComponentType } from 'react'
import type { SduiNode } from './types.js'

export type SduiComponent = ComponentType<Record<string, unknown>>

const DEFAULT_COMPONENTS: Record<string, string> = {
  Screen: 'Screen',
  ListView: 'ListView',
  MapView: 'MapView',
  DataTable: 'DataTable',
  KanbanBoard: 'KanbanBoard',
  Carousel: 'Carousel',
  HeroCard: 'HeroCard',
  DetailBlock: 'DetailBlock',
  RichText: 'RichText',
  RichTextBlock: 'RichTextBlock',
  ComponentBlock: 'ComponentBlock',
  color: 'ColorField',
  decimal: 'DecimalField',
  time: 'TimeField',
  password: 'PasswordField',
  richtext: 'RichText',
  blocks: 'Blocks',
  HorizontalCarousel: 'HorizontalCarousel',
  VisualQueryList: 'VisualQueryList',
  ContentCard: 'ContentCard',
  GlobalRegion: 'GlobalRegion',
}

/** Registre de composants SDUI : surcharge par nom de type, fallback texte. */
export function createSduiRegistry(overrides: Record<string, SduiComponent> = {}) {
  const registry = new Map<string, SduiComponent>()
  return {
    register(type: string, component: SduiComponent): void {
      registry.set(type, component)
    },
    resolve(node: SduiNode): SduiComponent | null {
      return registry.get(node.type) ?? overrides[node.type] ?? null
    },
    has(type: string): boolean {
      return registry.has(type) || type in overrides
    },
    knownTypes(): string[] {
      return [...new Set([...Object.keys(DEFAULT_COMPONENTS), ...registry.keys(), ...Object.keys(overrides)])]
    },
  }
}
