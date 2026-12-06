import type { Hono } from 'hono'
import type { CmsContext } from '../cms-context.js'

/** Événement CMS générique émis sur le bus (forme stable pour les plugins). */
export interface CmsPluginEvent {
  type: string
  siteId: string | null
  documentId?: string
  entityUid?: string
  payload?: Record<string, unknown>
}

/** Outil MCP enregistrable par un plugin. */
export interface McpToolDef {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  handler: (args: Record<string, unknown>, ctx: PluginContext) => Promise<unknown>
}

/** Slot Studio exposé par un plugin (D15) : onglet, widget de champ, slot de carte, bloc de page. */
export interface StudioSlotDef {
  area: 'tab' | 'fieldWidget' | 'cardSlot' | 'pageBlock'
  name: string
  label: string
  /** Nom de composant résolu côté frontend (registre `resolvePluginComponent`). */
  component?: string
  /** Route Studio cible pour les onglets (ex. /studio/[siteSlug]/plugin/forms). */
  route?: string
  /** Métadonnées libres (ex. entityUid pour un widget de champ). */
  meta?: Record<string, unknown>
}

/** Worker déclaré par un plugin (D15) : file BullMQ + handler exécuté in-process. */
export interface PluginWorkerDef {
  queue: string
  name: string
  concurrency?: number
  handler: (payload: never, ctx: PluginContext) => Promise<void>
}

export interface PluginContext {
  cms?: CmsContext
}

/** Contrat d'une extension full-stack : routes + MCP + slots Studio + workers + événements. */
export interface CmsPlugin {
  name: string
  version: string
  registerRoutes: (app: Hono, ctx: PluginContext) => void
  registerMcpTools?: (addTool: (tool: McpToolDef) => void, ctx: PluginContext) => void
  registerStudioSlots?: (addSlot: (slot: StudioSlotDef) => void, ctx: PluginContext) => void
  registerWorkers?: (addWorker: (worker: PluginWorkerDef) => void, ctx: PluginContext) => void
  onDocumentEvent?: (event: CmsPluginEvent) => void
}
