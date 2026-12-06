import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { createTokenAuthorizer } from '../src/cms/auth/rbac-middleware.js'
import { generateToken } from '../src/cms/auth/token-service.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryAiStores } from './helpers/memory-ai-stores.js'
import type { BlueprintRequest } from '../src/cms/ai/blueprint.schema.js'

const BOOTSTRAP = 'rsk_ai_bootstrap_test_token_0123456789abcdef'

function blueprint(): BlueprintRequest {
  return {
    idempotencyKey: 'bp-demo-001',
    strategy: 'upsert',
    dryRun: false,
    blueprint: {
      site: { slug: 'ia-site', name: 'Site IA', status: 'published' },
      entityTypes: [
        { uid: 'categorie', displayName: 'Catégorie', singularName: 'catégorie', pluralName: 'catégories', fields: [{ name: 'nom', label: 'Nom', fieldType: 'string', required: true }] },
        { uid: 'auteur', displayName: 'Auteur', singularName: 'auteur', pluralName: 'auteurs', fields: [{ name: 'nom', label: 'Nom', fieldType: 'string', required: true }] },
        {
          uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles',
          fields: [
            { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
            { name: 'publie', label: 'Publié', fieldType: 'boolean' },
            { name: 'categorie', label: 'Catégorie', fieldType: 'relation', relationConfig: { targetEntityUid: 'categorie', cardinality: 'manyToOne', inverseField: 'articles' } },
            { name: 'auteur', label: 'Auteur', fieldType: 'relation', relationConfig: { targetEntityUid: 'auteur', cardinality: 'manyToOne', inverseField: 'articles' } },
          ],
        },
      ],
      cardTemplates: [
        { uid: 'card-cat', name: 'Cat', entityUid: 'categorie', defaultDepth: 1, slots: { header: [{ id: 'h', kind: 'field', path: 'nom', widget: 'title' }], children: [{ id: 'c', kind: 'nested_card', relationField: 'articles', cardTemplateUid: 'card-art', layout: 'grid', maxItems: 6 }] } },
        { uid: 'card-art', name: 'Art', entityUid: 'article', defaultDepth: 2, slots: { header: [{ id: 'h', kind: 'field', path: 'titre', widget: 'title' }], children: [{ id: 'c', kind: 'nested_card', relationField: 'auteur', cardTemplateUid: 'card-aut', layout: 'stack' }] } },
        { uid: 'card-aut', name: 'Aut', entityUid: 'auteur', defaultDepth: 3, slots: { header: [{ id: 'h', kind: 'field', path: 'nom', widget: 'title' }] } },
      ],
      views: [
        { uid: 'v-list', name: 'Liste', entityUid: 'article', cardTemplateUid: 'card-art', queryConfig: { status: 'published', sort: 'createdAt:desc', limit: 10 }, exposedFilters: [{ field: 'publie', type: 'boolean' }], displayMode: 'grid' },
        { uid: 'v-cats', name: 'Catégories', entityUid: 'categorie', cardTemplateUid: 'card-cat', displayMode: 'carousel' },
      ],
      pages: [
        { slug: 'accueil', path: '/', title: 'Accueil', status: 'published', blocks: [{ type: 'view', viewUid: 'v-list' }] },
        { slug: 'article', path: '/articles/:slug', title: 'Article', pageKind: 'entity_detail', boundEntityUid: 'article', status: 'published' },
      ],
      seedDocuments: [
        { ref: 'cat1', entityUid: 'categorie', data: { nom: 'Patrimoine' }, status: 'published' },
        { ref: 'aut1', entityUid: 'auteur', data: { nom: 'Alice' }, status: 'published' },
        { ref: 'art1', entityUid: 'article', data: { titre: 'Petite Venise', publie: true }, relations: { categorie: '$cat1', auteur: '$aut1' }, status: 'published' },
      ],
    },
  }
}

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const ai = createMemoryAiStores()
  const docStore = createMemoryDocStore()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const service = createDocumentService({ store: docStore, registry, tagCache: createMemoryTagCache(), aliases: pres.aliases })
  const generated = generateToken()
  await ai.tokens.create({ name: 'ia-test', scopes: ['ai:read', 'blueprint:apply', 'snapshot:rollback', 'content:read'] }, generated.prefix, generated.hash)
  const authorizer = createTokenAuthorizer({ tokens: ai.tokens, bootstrapToken: BOOTSTRAP })
  const app = createApp({
    authorizer,
    documents: { sites: stores.sites, service },
    presentation: { sites: stores.sites, cards: pres.cards, views: pres.views, pages: pres.pages, registry },
    render: { sites: stores.sites, pages: pres.pages, aliases: pres.aliases, views: pres.views, cards: pres.cards, registry, documents: (s, u) => service.documents(s, u), service },
    ai: { sites: stores.sites, registry, cards: pres.cards, views: pres.views, pages: pres.pages, docStore, entities: stores.entities, fields: stores.fields, snapshots: ai.snapshots, audit: ai.audit, tagCache: createMemoryTagCache() },
  })
  return { stores, pres, ai, registry, service, app, token: generated.plaintext, schemaService }
}

describe('Phase 4 — sécurité tokens', () => {
  it('401 sans token, 403 avec scope insuffisant, 200 avec bootstrap', async () => {
    const { app, ai } = await setup()
    const noToken = await app.request('/api/v1/ai/capabilities')
    assert.equal(noToken.status, 401)
    const limited = generateToken()
    await ai.tokens.create({ name: 'limited', scopes: ['content:read'] }, limited.prefix, limited.hash)
    const badScope = await app.request('/api/v1/ai/capabilities', { headers: { authorization: `Bearer ${limited.plaintext}` } })
    assert.equal(badScope.status, 403)
    const ok = await app.request('/api/v1/ai/capabilities', { headers: { authorization: `Bearer ${BOOTSTRAP}` } })
    assert.equal(ok.status, 200)
    const manifest = (await ok.json()) as { protocolVersion: string; maxVisualCardDepth: number; fieldTypes: string[] }
    assert.equal(manifest.protocolVersion, '1.0')
    assert.equal(manifest.maxVisualCardDepth, 3)
    assert.ok(manifest.fieldTypes.includes('geo_point'))
  })
})

describe('Phase 4 — blueprint IA bout en bout', () => {
  it('dryRun n\u2019\u00e9crit rien, apply cr\u00e9e le site complet, idempotencyKey \u00e9vite les doublons, export + rollback + MCP', async () => {
    const { app, token, pres, service, stores } = await setup()
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${token}` }
    const post = (path: string, body: unknown) => app.request(path, { method: 'POST', headers, body: JSON.stringify(body) })

    const dry = await post('/api/v1/ai/blueprint', { ...blueprint(), dryRun: true })
    assert.equal(dry.status, 200)
    const dryJson = (await dry.json()) as { applied: boolean; plan: { valid: boolean } }
    assert.equal(dryJson.applied, false)
    assert.equal(dryJson.plan.valid, true)
    assert.equal((await stores.sites.listActive()).length, 0, 'dryRun ne doit rien \u00e9crire')

    const apply = await post('/api/v1/ai/blueprint', blueprint())
    assert.equal(apply.status, 201)
    const applied = (await apply.json()) as { applied: boolean; siteSlug: string; snapshotId?: string; summary: { created: number } }
    assert.equal(applied.applied, true)
    assert.equal(applied.siteSlug, 'ia-site')
    assert.ok(applied.summary.created >= 8)

    const again = await post('/api/v1/ai/blueprint', blueprint())
    const replayed = (await again.json()) as { replayed?: boolean }
    assert.equal(replayed.replayed, true, 'idempotencyKey rejou\u00e9 sans doublon')
    const site = await stores.sites.findBySlug('ia-site')
    assert.ok(site)
    assert.equal((await pres.cards.listBySite(site.id)).length, 3)
    assert.equal((await pres.views.listBySite(site.id)).length, 2)
    assert.equal((await pres.pages.listBySite(site.id)).length, 2)
    const artPage = await service.documents(site.id, 'article').findMany({ status: 'all', populate: ['categorie', 'auteur'] })
    assert.equal(artPage.items.length, 1)
    const rel = artPage.items[0].relations as Record<string, { data: { nom: string } }>
    assert.equal(rel.categorie.data.nom, 'Patrimoine')
    assert.equal(rel.auteur.data.nom, 'Alice')

    const home = await app.request('/api/v1/render/ia-site/resolve?path=/')
    assert.equal(home.status, 200)
    const homeJson = (await home.json()) as { viewsData: Record<string, { items: unknown[] }> }
    assert.equal(homeJson.viewsData['v-list'].items.length, 1)

    const exp = await app.request('/api/v1/ai/export/ia-site', { headers: { authorization: `Bearer ${token}` } })
    assert.equal(exp.status, 200)
    const exported = (await exp.json()) as { entityTypes: { uid: string }[]; site: { slug: string } }
    assert.equal(exported.site.slug, 'ia-site')
    assert.equal(exported.entityTypes.length, 3)

    const rollback = await post(`/api/v1/ai/snapshots/${applied.snapshotId}/rollback`, {})
    assert.equal(rollback.status, 200)
    const rb = (await rollback.json()) as { restored: boolean }
    assert.equal(rb.restored, true)

    const mcp = await post('/api/v1/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'cms_query_documents', arguments: { siteSlug: 'ia-site', entityUid: 'article', query: { status: 'all' } } } })
    assert.equal(mcp.status, 200)
    const mcpJson = (await mcp.json()) as { result: { content: { text: string }[] } }
    const payload = JSON.parse(mcpJson.result.content[0].text) as { items: unknown[] }
    assert.equal(payload.items.length, 1)
  })
})
