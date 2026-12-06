import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { ApiError } from '../src/lib/errors.js'
import { createSchemaLoader } from '../src/cms/admin/schema-loader.js'
import { createSchemaService } from '../src/cms/admin/schema-service.js'
import { createSchemaRegistry } from '../src/cms/registry/schema-registry.js'
import { createDocumentService } from '../src/cms/documents/document-service.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import { mockEmbed, createEmbedder, isEmbeddingEnabled } from '../src/cms/ai/embeddings.js'
import { hybridSearch, rrfScore, type HybridHit } from '../src/cms/ai/hybrid-search.js'
import { diffBlueprints } from '../src/cms/ai/blueprint-diff.js'
import type { Blueprint } from '../src/cms/ai/blueprint.schema.js'
import { callMcpTool } from '../src/mcp/cms-mcp-tools.js'
import type { McpDeps } from '../src/mcp/cms-mcp-handler.js'
import type { Authorizer } from '../src/cms/auth/authorizer.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryAiStores } from './helpers/memory-ai-stores.js'
import { createMemoryEmbeddingStore } from './helpers/memory-embedding-store.js'

const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }
const DIM = 64

function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / ((Math.sqrt(na) || 1) * (Math.sqrt(nb) || 1))
}

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const ai = createMemoryAiStores()
  const docStore = createMemoryDocStore()
  const tagCache = createMemoryTagCache()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const service = createDocumentService({ store: docStore, registry, tagCache, events })
  const embeddings = createMemoryEmbeddingStore()
  const embedder = createEmbedder({ EMBEDDING_PROVIDER: 'mock', EMBEDDING_DIM: String(DIM) })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr'] })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
    { name: 'secret', label: 'Secret', fieldType: 'string' },
  ])
  const api = service.documents(site.id, 'article')
  const docA = await api.create({ data: { titre: 'Visite du château de Chambord', secret: 'secret-a' }, status: 'published', slug: 'a' }, ACTOR)
  const docB = await api.create({ data: { titre: 'Jardins botaniques de Villandry', secret: 'secret-b' }, status: 'published', slug: 'b' }, ACTOR)
  await api.create({ data: { titre: 'Brouillon château interne', secret: 'secret-c' }, status: 'draft', slug: 'c' }, ACTOR)
  await embeddings.upsertChunk({ siteId: site.id, docRowId: docA.id, entityUid: 'article', chunk: 'visite château chambord', embedding: mockEmbed('visite château chambord', DIM) })
  await embeddings.upsertChunk({ siteId: site.id, docRowId: docB.id, entityUid: 'article', chunk: 'château médiéval fort', embedding: mockEmbed('château médiéval fort', DIM) })
  const rbacAuthorizer: Authorizer = {
    authorize: async (c, scope) => {
      if (c.req.header('authorization') !== 'Bearer ok') throw new ApiError(401, 'UNAUTHORIZED', 'Token requis.')
      if (scope !== 'content:read') throw new ApiError(403, 'FORBIDDEN', 'Scope insuffisant.')
      return { type: 'user', id: 'u1', scopes: ['content:read'], fieldRules: { deny: ['secret'] } }
    },
  }
  const app = createApp({ authorizer: rbacAuthorizer, search: { sites: stores.sites, service, embeddings, embedder } })
  const mcpDeps: McpDeps = {
    sites: stores.sites, registry, cards: pres.cards, views: pres.views, pages: pres.pages,
    docStore, entities: stores.entities, fields: stores.fields, snapshots: ai.snapshots, audit: ai.audit, tagCache, embeddings, embedder,
  }
  return { stores, pres, service, app, site, docA, docB, embeddings, embedder, mcpDeps }
}

describe('Phase 4 lot 4.2 — embeddings (D14)', () => {
  it('mockEmbed déterministe, normé, cosinus significatif sur les tokens communs', () => {
    const a1 = mockEmbed('château visite', DIM)
    const a2 = mockEmbed('château visite', DIM)
    assert.deepEqual(a1, a2)
    assert.equal(a1.length, DIM)
    assert.ok(Math.abs(Math.sqrt(a1.reduce((s, v) => s + v * v, 0)) - 1) < 1e-9, 'vecteur unitaire')
    const shared = cosine(mockEmbed('château visite', DIM), mockEmbed('château fort', DIM))
    const disjoint = cosine(mockEmbed('château visite', DIM), mockEmbed('jardin botanique', DIM))
    assert.ok(shared > disjoint, `cosinus ${shared} > ${disjoint}`)
    assert.ok(shared > 0)
  })

  it('createEmbedder : mock par défaut, openai sans clé rejeté, isEmbeddingEnabled', () => {
    const mock = createEmbedder({ EMBEDDING_PROVIDER: 'mock', EMBEDDING_DIM: '32' })
    assert.equal(mock.dim, 32)
    assert.throws(() => createEmbedder({ EMBEDDING_PROVIDER: 'openai' }), /OPENAI_API_KEY/)
    assert.equal(isEmbeddingEnabled({}), true)
    assert.equal(isEmbeddingEnabled({ EMBEDDING_PROVIDER: 'off' }), false)
  })

  it('rrfScore : somme des 1/(k+rang)', () => {
    assert.ok(Math.abs(rrfScore([1]) - 1 / 61) < 1e-12)
    assert.ok(Math.abs(rrfScore([1, 2]) - (1 / 61 + 1 / 62)) < 1e-12)
  })
})

describe('Phase 4 lot 4.2 — hybridSearch RRF (D14)', () => {
  it('fusionne hit lexical + hit sémantique, hydrate le sémantique pur, exclut les brouillons', async () => {
    const { service, site, embeddings, embedder, docA, docB } = await setup()
    const hits = await hybridSearch({ service: service.documents(site.id, 'article'), embeddings, embedder }, { siteId: site.id, entityUid: 'article', q: 'château' })
    assert.equal(hits.length, 2)
    const byId = new Map<string, HybridHit>(hits.map((h) => [h.doc.id, h]))
    const a = byId.get(docA.id)
    const b = byId.get(docB.id)
    assert.ok(a && b)
    assert.equal(a.lexical, true)
    assert.equal(a.semantic, true)
    assert.equal(b.lexical, false)
    assert.equal(b.semantic, true)
    assert.equal((b.doc.data as { titre: string }).titre, 'Jardins botaniques de Villandry', 'hit sémantique hydraté via findOne')
    assert.ok(a.score > b.score, 'le hit double contribution dépasse le hit sémantique seul')
    assert.ok(!hits.some((h) => (h.doc.data as { titre?: string }).titre === 'Brouillon château interne'), 'brouillon exclu')
  })
})

describe('Phase 4 lot 4.2 — route sémantique + RBAC (D14)', () => {
  it('401 sans token, 404 site inconnu, 200 avec filtrage des champs interdits', async () => {
    const { app } = await setup()
    const noAuth = await app.request('/api/v1/cms/demo/article/semantic', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: 'château' }) })
    assert.equal(noAuth.status, 401)
    const unknown = await app.request('/api/v1/cms/inconnu/article/semantic', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ok' }, body: JSON.stringify({ q: 'château' }) })
    assert.equal(unknown.status, 404)
    const ok = await app.request('/api/v1/cms/demo/article/semantic', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ok' }, body: JSON.stringify({ q: 'château', limit: 10 }) })
    assert.equal(ok.status, 200)
    const body = (await ok.json()) as { items: { id: string; score: number; lexical: boolean; semantic: boolean; data: Record<string, unknown> }[] }
    assert.equal(body.items.length, 2)
    assert.ok(body.items.every((i) => !('secret' in i.data)), 'champ secret masqué par fieldRules')
    assert.ok(body.items.every((i) => typeof i.score === 'number' && typeof i.lexical === 'boolean' && typeof i.semantic === 'boolean'))
  })
})

describe('Phase 4 lot 4.2 — MCP cms_semantic_search + cms_blueprint_diff (D14/D03)', () => {
  it('cms_semantic_search retourne les hits RRF', async () => {
    const { mcpDeps } = await setup()
    const res = (await callMcpTool(mcpDeps, 'cms_semantic_search', { siteSlug: 'demo', entityUid: 'article', q: 'château', limit: 10 })) as { items: { id: string; slug: string | null; score: number }[] }
    assert.equal(res.items.length, 2)
    const slugs = res.items.map((i) => i.slug).sort()
    assert.deepEqual(slugs, ['a', 'b'])
    assert.ok(res.items[0].score > 0)
  })

  it('cms_blueprint_diff : create + delete destructif avec warning', async () => {
    const { mcpDeps } = await setup()
    const local = {
      site: { slug: 'demo', name: 'Démo' },
      entityTypes: [{ uid: 'nouveau', displayName: 'Nouveau', singularName: 'nouveau', pluralName: 'nouveaux', fields: [{ name: 'titre', label: 'Titre', fieldType: 'string', required: true }] }],
    }
    const res = (await callMcpTool(mcpDeps, 'cms_blueprint_diff', { siteSlug: 'demo', blueprint: local })) as { summary: Record<string, number>; warnings: string[]; entries: { uid: string; action: string; destructive: boolean }[] }
    assert.equal(res.summary.create, 1)
    assert.equal(res.summary.delete, 1)
    assert.ok(res.warnings.some((w) => w.includes('article')))
    const del = res.entries.find((e) => e.uid === 'article')
    assert.equal(del?.action, 'delete')
    assert.equal(del?.destructive, true)
  })
})

describe('Phase 4 lot 4.2 — diffBlueprints unitaire', () => {
  it('create/update/delete/unchanged + alertes destructives', () => {
    const remote = { entityTypes: [{ uid: 'a', v: 1 }, { uid: 'b', v: 2 }], components: [], cardTemplates: [], views: [], pages: [] } as unknown as Blueprint
    const local = { entityTypes: [{ uid: 'a', v: 1 }, { uid: 'c', v: 3 }], components: [], cardTemplates: [], views: [], pages: [] } as unknown as Blueprint
    const diff = diffBlueprints(local, remote)
    assert.equal(diff.summary.unchanged, 1)
    assert.equal(diff.summary.create, 1)
    assert.equal(diff.summary.delete, 1)
    assert.equal(diff.warnings.length, 1)
    assert.ok(diff.entries.find((e) => e.uid === 'b')?.destructive)
    const changed = diffBlueprints({ ...local, entityTypes: [{ uid: 'a', v: 99 }] } as unknown as Blueprint, remote)
    assert.equal(changed.summary.update, 1)
  })
})
