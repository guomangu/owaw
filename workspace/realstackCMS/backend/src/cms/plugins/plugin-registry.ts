import { resolve } from 'node:path'
import type { Hono } from 'hono'
import type { CmsPlugin, McpToolDef, PluginContext, PluginWorkerDef, StudioSlotDef } from './plugin.types.js'
import type { EventBus } from '../events/event-bus.js'
import { formsPlugin } from './builtin/forms/index.js'

/** Parse `ENABLED_PLUGINS` ("forms,path:./examples/...") en entrées (nom builtin ou chemin). */
export function parseEnabledPlugins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Plugins embarqués chargeables par nom (D12 : `forms` officiel). */
export const BUILTIN_PLUGINS: Record<string, (ctx: PluginContext) => CmsPlugin> = { forms: (ctx) => formsPlugin(ctx) }

/**
 * Charge les plugins activés via ENABLED_PLUGINS : nom builtin (`forms`) ou `path:<fichier>`
 * (module dont le default export est un CmsPlugin ou une factory `(ctx) => CmsPlugin`).
 */
export async function loadEnabledPlugins(raw: string | undefined, ctx: PluginContext): Promise<CmsPlugin[]> {
  const plugins: CmsPlugin[] = []
  for (const entry of parseEnabledPlugins(raw)) {
    if (entry.startsWith('path:')) {
      const mod = (await import(resolve(entry.slice(5)))) as { default?: CmsPlugin | ((ctx: PluginContext) => CmsPlugin) }
      const plugin = typeof mod.default === 'function' ? mod.default(ctx) : mod.default
      if (!plugin || !plugin.name) throw new Error(`Plugin invalide (default export) : ${entry}`)
      plugins.push(plugin)
    } else if (BUILTIN_PLUGINS[entry]) {
      plugins.push(BUILTIN_PLUGINS[entry](ctx))
    } else {
      throw new Error(`Plugin inconnu dans ENABLED_PLUGINS : "${entry}" (builtin: ${Object.keys(BUILTIN_PLUGINS).join(', ')} ; ou path:./... )`)
    }
  }
  return plugins
}

/** Monte les routes de chaque plugin sur l'application Hono. */
export function registerPluginRoutes(app: Hono, plugins: CmsPlugin[], ctx: PluginContext): void {
  for (const plugin of plugins) plugin.registerRoutes(app, ctx)
}

/** Abonne chaque plugin au bus d'événements (hook onDocumentEvent, wildcard). */
export function subscribePluginEvents(bus: EventBus, plugins: CmsPlugin[]): void {
  for (const plugin of plugins) {
    if (plugin.onDocumentEvent) {
      const handler = plugin.onDocumentEvent.bind(plugin)
      bus.on('*', (event) => {
        Promise.resolve(handler(event)).catch((error) => console.error(`[plugin ${plugin.name}] onDocumentEvent :`, error))
      })
    }
  }
}

/** Collecte les outils MCP déclarés par les plugins. */
export function collectPluginMcpTools(plugins: CmsPlugin[], ctx: PluginContext): McpToolDef[] {
  const tools: McpToolDef[] = []
  for (const plugin of plugins) plugin.registerMcpTools?.((tool) => tools.push(tool), ctx)
  return tools
}

/** Collecte les slots Studio déclarés par les plugins. */
export function collectStudioSlots(plugins: CmsPlugin[], ctx: PluginContext): (StudioSlotDef & { plugin: string })[] {
  const slots: (StudioSlotDef & { plugin: string })[] = []
  for (const plugin of plugins) plugin.registerStudioSlots?.((slot) => slots.push({ ...slot, plugin: plugin.name }), ctx)
  return slots
}

/** Collecte les workers déclarés par les plugins. */
export function collectPluginWorkers(plugins: CmsPlugin[], ctx: PluginContext): (PluginWorkerDef & { plugin: string })[] {
  const workers: (PluginWorkerDef & { plugin: string })[] = []
  for (const plugin of plugins) plugin.registerWorkers?.((worker) => workers.push({ ...worker, plugin: plugin.name }), ctx)
  return workers
}
