import { createElement, Fragment, type ReactNode } from 'react'
import { Linking, Text, View } from 'react-native'
import type { SduiNode } from './types.js'
import { toViewModel, type ViewModel } from './view-model.js'
import type { createSduiRegistry } from './registry.js'
import { blockNodes, richTextLeaves, safeWidgetProps } from './strapi-widgets.js'

type Registry = ReturnType<typeof createSduiRegistry>

function renderNode(node: ViewModel, registry: Registry, key: string): ReactNode {
  const props = safeWidgetProps(node.type, node.props)
  const Component = registry.resolve({ type: node.type, props: node.props })
  const children = node.children.map((child, i) => renderNode(child, registry, `${key}.${i}`))
  if (node.type.toLowerCase() === 'richtext') return createElement(Text, { key }, ...richTextLeaves(props.value).map((leaf, i) => createElement(Text, { key: `${key}.leaf.${i}`, style: { fontWeight: leaf.bold ? 'bold' : 'normal', fontStyle: leaf.italic ? 'italic' : 'normal', fontFamily: leaf.code ? 'monospace' : undefined }, accessibilityRole: leaf.url ? 'link' : undefined, onPress: leaf.url ? () => void Linking.openURL(leaf.url!) : undefined }, leaf.text)))
  if (node.type.toLowerCase() === 'blocks') children.push(...blockNodes(props.blocks).map((block, i) => renderNode({ ...block, source: null, children: [] }, registry, `${key}.block.${i}`)))
  if (!Component) {
    return createElement(
      View,
      { key },
      createElement(Text, null, `[${node.type}]`),
      ...children
    )
  }
  return createElement(Component as never, { key, node, ...props }, ...children)
}

/** Rend un arbre SDUI (Screen) via le registre de composants, avec fallback texte. */
export function SduiRenderer({ screen, registry, platforms }: { screen: SduiNode; registry: Registry; platforms?: string[] }) {
  const model = toViewModel(screen, platforms)
  if (!model) return null
  const regions = Object.entries(screen.globalRegions ?? {}).flatMap(([name, value]) => (Array.isArray(value) ? value : [value]).map((region, i) => renderNode(toViewModel(region, platforms) ?? { type: 'GlobalRegion', props: { name }, source: null, children: [] }, registry, `region.${name}.${i}`)))
  return createElement(Fragment, null, ...regions, renderNode(model, registry, 'root'))
}
