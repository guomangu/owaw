import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import { collectPluginMcpTools, collectPluginWorkers, collectStudioSlots } from '../cms/plugins/plugin-registry.js'
import type { CmsPlugin, PluginContext } from '../cms/plugins/plugin.types.js'

export interface PluginsRouterDeps {
  plugins: CmsPlugin[]
  ctx?: PluginContext
  authorizer?: Authorizer
}

/** GET /api/v1/plugins : plugins activés + slots Studio + outils MCP + workers (D15). */
export function createPluginsRouter(deps: PluginsRouterDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const ctx = deps.ctx ?? {}
  router.get('/api/v1/plugins', async (c) => {
    await auth.authorize(c, 'site:read')
    return c.json({
      items: deps.plugins.map((p) => ({ name: p.name, version: p.version })),
      slots: collectStudioSlots(deps.plugins, ctx),
      mcpTools: collectPluginMcpTools(deps.plugins, ctx).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
      workers: collectPluginWorkers(deps.plugins, ctx).map((w) => ({ plugin: w.plugin, queue: w.queue, name: w.name })),
    })
  })
  return router
}
