/** Nœud SDUI sérialisé par le backend (`GET /api/v1/render/:site/resolve?target=expo`). */
export interface SduiNode {
  type: string
  props: Record<string, unknown>
  platforms?: string[]
  children?: SduiNode[]
  format?: 'bold' | 'italic' | 'code' | 'link'
  url?: string
  focalPoint?: { x: number; y: number }
  blocks?: SduiNode[]
  globalRegions?: Record<string, SduiNode | SduiNode[]>
}

export interface CanvasRenderResult {
  resolvedTree: SduiNode
  globalRegions: Record<string, SduiNode | SduiNode[]>
}

export interface SduiScreen extends SduiNode {
  type: 'Screen'
}
