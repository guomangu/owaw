import { Hono } from 'hono'
import { z } from 'zod'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { SchemaRegistry } from '../cms/registry/schema-registry.js'
import type { CardStore } from '../cms/cards/card-repo.js'
import type { ViewStore } from '../cms/views/view-repo.js'
import type { PageStore } from '../cms/pages/page-repo.js'
import { BlueprintRequestSchema } from '../cms/ai/blueprint.schema.js'
import { RECIPE_CATALOG } from '../cms/canvas/recipe-catalog.js'
import { compileMacroBlueprint } from '../cms/ai/ai-macro-blueprint.js'
import { expandSitePreset } from '../cms/ai/ai-site-preset-compiler.js'
import { generateLlmsDoc } from '../cms/ai/ai-llms-doc.js'
import { applyBlueprint, type ApplierDeps } from '../cms/ai/blueprint-applier.js'
import { exportBlueprint, rollbackSnapshot, type SnapshotServiceDeps } from '../cms/ai/snapshot-service.js'
import { buildCapabilities } from '../cms/ai/capabilities-service.js'
import { generateOpenApi } from '../cms/ai/openapi-generator.js'
import { generateSdk } from '../cms/ai/sdk-generator.js'
import { handleMcpRequest, type McpDeps } from '../mcp/cms-mcp-handler.js'
import { ApiError } from '../lib/errors.js'
import { registerSnapshotDiff } from './cms-ai-snapshot-diff.js'
import { registerAiControlRoutes } from './cms-ai-control-routes.js'
export type CmsAiDeps = Partial<ApplierDeps> & Partial<SnapshotServiceDeps> & McpDeps & {
  sites: SiteStore
  registry: SchemaRegistry
  cards: CardStore
  views: ViewStore
  pages: PageStore
  authorizer?: Authorizer
}
/** AI Control Plane : capabilities, OpenAPI, blueprint, snapshots/rollback, export, MCP. */
export function createCmsAiRouter(deps: CmsAiDeps): Hono {
  const router = new Hono(), auth = deps.authorizer ?? allowAllAuthorizer
  registerSnapshotDiff(router, deps as SnapshotServiceDeps, auth)
  registerAiControlRoutes(router, deps, auth)
  router.get('/api/v1/ai/llms.txt', (c) => c.text(generateLlmsDoc(), 200, { 'content-type': 'text/markdown; charset=utf-8' }))
  router.get('/api/v1/ai/schema-pack', (c) => c.json({ fieldTypes: ['string','text','richtext','number','boolean','date','datetime','email','url','relation','media','json','geo_point'], recipes: RECIPE_CATALOG.map(recipe => recipe.id), canvasBlocks: ['ui.text','ui.image','ui.button','ui.card','ui.form_embed','ui.reaction_bar'], macroSchema: { required: ['blueprint.site.slug','blueprint.site.name'], optional: ['idempotencyKey','dryRun','strategy','blueprint.entityTypes','blueprint.cardTemplates','blueprint.views','blueprint.pages','blueprint.forms'] } }))
  router.post('/api/v1/ai/blueprint/macro', async (c) => {
    const actor = await auth.authorize(c, 'sites:write'), raw = await c.req.json().catch(() => ({})) as Record<string, unknown>, key = c.req.header('Idempotency-Key')
    const compiled = compileMacroBlueprint({ ...raw, ...(key ? { idempotencyKey: key } : {}) })
    if (!compiled.ok) throw new ApiError(400, 'MACRO_BLUEPRINT_INVALID', 'Macro blueprint invalide.', { errors: compiled.errors })
    const req = BlueprintRequestSchema.parse(compiled.request), result = await applyBlueprint(deps as ApplierDeps, req, actor) as Record<string, any>
    const summary = result.summary ?? {}
    return c.json({ applied: result.applied, dryRun: req.dryRun ?? false, replayed: result.replayed ?? false, siteSlug: result.siteSlug, snapshotId: result.snapshotId, summary: { created: summary.created ?? 0, updated: summary.updated ?? 0, skipped: summary.skipped ?? 0 } }, req.dryRun ? 200 : 201)
  })
  router.post('/api/v1/ai/site-presets/compile', async c => {
    const raw = await c.req.json().catch(() => ({})) as Record<string, unknown>, dryRun = Boolean(raw.dryRun)
    await auth.authorize(c, 'sites:write'); const expanded = expandSitePreset(raw), result = compileMacroBlueprint(expanded)
    if (!result.ok) throw new ApiError(400, 'PRESET_INVALID', 'Preset invalide.', { errors: result.errors })
    return c.json({ compiled: true, dryRun, request: result.request, summary: result.summary }) })
  router.get('/api/v1/ai/capabilities', async (c) => {
    const actor = await auth.authorize(c, 'ai:read')
    void actor
    return c.json(await buildCapabilities(deps, c.req.query('siteSlug')))
  })
  router.get('/api/v1/openapi.json', async (c) => {
    const siteSlug = c.req.query('siteSlug')
    let entityTypes: Awaited<ReturnType<SchemaRegistry['getSchema']>>['entityTypes'] = []
    if (siteSlug) {
      const site = await deps.sites.findBySlug(siteSlug)
      if (site) entityTypes = (await deps.registry.getSchema(site.id)).entityTypes
    }
    return c.json(generateOpenApi(siteSlug, entityTypes))
  })
  router.get('/api/v1/ai/sdk/:siteSlug', async (c) => {
    await auth.authorize(c, 'ai:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const schema = await deps.registry.getSchema(site.id)
    return c.text(generateSdk(site.slug, schema), 200, { 'content-type': 'application/typescript; charset=utf-8' })
  })
  router.post('/api/v1/ai/blueprint', async (c) => {
    const actor = await auth.authorize(c, 'blueprint:apply')
    const req = BlueprintRequestSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await applyBlueprint(deps as ApplierDeps, req, actor), req.dryRun ? 200 : 201)
  })
  router.post('/api/v1/ai/snapshots/:snapshotId/rollback', async (c) => {
    const actor = await auth.authorize(c, 'snapshot:rollback')
    return c.json(await rollbackSnapshot(deps as SnapshotServiceDeps, c.req.param('snapshotId'), actor))
  })
  router.get('/api/v1/ai/export/:siteSlug', async (c) => {
    await auth.authorize(c, 'ai:read')
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    const includeDocuments = c.req.query('includeDocuments') === 'true'
    return c.json(await exportBlueprint(deps as SnapshotServiceDeps, site.id, includeDocuments))
  })
  router.get('/api/v1/ai/snapshots', async (c) => {
    await auth.authorize(c, 'ai:read')
    const siteSlug = c.req.query('siteSlug')
    const site = siteSlug ? await deps.sites.findBySlug(siteSlug) : null
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return c.json({ items: await deps.snapshots!.listBySite(site.id, 50) })
  })
  router.post('/api/v1/mcp', async (c) => {
    await auth.authorize(c, 'ai:read')
    const body = z.union([z.record(z.string(), z.unknown()), z.array(z.record(z.string(), z.unknown()))]).parse(await c.req.json().catch(() => ({})))
    return c.json(await handleMcpRequest(deps as McpDeps, body))
  }); return router
}
