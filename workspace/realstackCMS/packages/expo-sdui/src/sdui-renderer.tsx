import { createElement, Fragment, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import type { SduiNode } from './types.js'
import { toViewModel, type ViewModel } from './view-model.js'
import type { createSduiRegistry } from './registry.js'

type Registry = ReturnType<typeof createSduiRegistry>

function renderNode(node: ViewModel, registry: Registry, key: string): ReactNode {
  const Component = registry.resolve({ type: node.type, props: node.props })
  const children = node.children.map((child, i) => renderNode(child, registry, `${key}.${i}`))
  if (!Component) {
    return createElement(
      View,
      { key },
      createElement(Text, null, `[${node.type}]`),
      ...children
    )
  }
  return createElement(Component as never, { key, node, ...node.props }, ...children)
}

/** Rend un arbre SDUI (Screen) via le registre de composants, avec fallback texte. */
export function SduiRenderer({ screen, registry, platforms }: { screen: SduiNode; registry: Registry; platforms?: string[] }) {
  const model = toViewModel(screen, platforms)
  if (!model) return null
  return createElement(Fragment, null, renderNode(model, registry, 'root'))
}
