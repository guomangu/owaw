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
import { publishRelease, rollbackRelease, snapshotOfDoc } from '../src/cms/releases/release-service.js'
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryPresentationStores } from './helpers/memory-presentation-stores.js'
import { createMemoryReleaseStore } from './helpers/memory-release-store.js'

const ACTOR: ActorContext = { type: 'ai', id: 'mcp', scopes: ['*'] }

async function setup() {
  const stores = createMemoryStores()
  const pres = createMemoryPresentationStores()
  const docStore = createMemoryDocStore()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const releases = createMemoryReleaseStore()
  const tagCache = createMemoryTagCache()
  const service = createDocumentService({ store: docStore, registry, tagCache, events, releases, siteResolver: (id) => stores.sites.findById(id) })
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo', domain: 'demo.example.com', defaultLocale: 'fr', locales: ['fr', 'en'] })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
  ])
  await pres.pages.upsert(site.id, 'p2', { slug: 'article', path: '/article/:slug', title: 'Article', pageKind: 'entity_detail', boundEntityUid: 'article', status: 'published', locale: 'fr' })
  const docA = await service.documents(site.id, 'article').create({ data: { titre: 'Version A' }, status: 'published', slug: 'a' }, ACTOR)
  const docB = await service.documents(site.id, 'article').create({ data: { titre: 'Version B' }, status: 'published', slug: 'b' }, ACTOR)
  // brouillons candidats à la release
  await service.documents(site.id, 'article').update(docA.id, { data: { titre: 'Version A v2' } }, ACTOR)
  await service.documents(site.id, 'article').update(docB.id, { data: { titre: 'Version B v2' } }, ACTOR)
  const enqueued: { queue: string; name: string; payload: unknown }[] = []
  const app = createApp({
    releases: { sites: stores.sites, releases, docStore, tagCache, events, enqueue: async (q, n, p) => void enqueued.push({ queue: q, name: n, payload: p }) },
    render: { sites: stores.sites, pages: pres.pages, aliases: pres.aliases, views: pres.views, cards: pres.cards, registry, redirects: undefined, documents: (s, u) => service.documents(s, u), service, previewToken: 'tok' },
  })
  return { stores, docStore, releases, service, app, site, docA, docB, enqueued }
}

describe('Phase 3 lot 3.3 — Content Releases atomiques (D11)', () => {
  it('création + ajout d’items (snapshot) + publish atomique + rollback atomique', async () => {
    const { releases, docStore, site, docA, docB } = await setup()
    const release = await releases.create(site.id, { name: 'Lancement', createdBy: 'studio' })
    const snapA = await snapshotOfDoc(docStore, docA.id)
    const snapB = await snapshotOfDoc(docStore, docB.id)
    await releases.addItem(release.id, { docRowId: docA.id, entityUid: 'article', snapshot: snapA })
    await releases.addItem(release.id, { docRowId: docB.id, entityUid: 'article', snapshot: snapB })
    const result = await publishRelease({ releases, docStore }, release.id)
    assert.equal(result.published.length, 2)
    assert.equal(result.release.status, 'published')
    // previousSnapshot enregistrés (rollback possible)
    const items = await releases.listItems(release.id)
    assert.ok(items.every((i) => i.previousSnapshot))
    const rolled = await rollbackRelease({ releases, docStore }, release.id)
    assert.equal(rolled.status, 'rolled_back')
    // après rollback, les docs retrouvent leur snapshot précédent
    const [rowA] = await docStore.docsByIds([docA.id])
    assert.equal((rowA.data as { titre: string }).titre, 'Version A v2', 'previous = état avant publish (v2 brouillon)')
  })

  it('routes : CRUD + publish + rollback + schedule (enqueue) + preview render ?releaseId= avec token', async () => {
    const { app, site, docA, enqueued, service, releases, docStore } = await setup()
    const created = await app.request('/api/v1/admin/sites/demo/releases', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Campagne' }) })
    assert.equal(created.status, 201)
    const release = (await created.json()) as { id: string }
    const item = await app.request(`/api/v1/admin/sites/demo/releases/${release.id}/items`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ docRowId: docA.id, entityUid: 'article' }) })
    assert.equal(item.status, 201)
    // preview sans token → 401
    const noToken = await app.request(`/api/v1/render/demo/resolve?path=/article/a&releaseId=${release.id}`)
    assert.equal(noToken.status, 401)
    // preview avec token → brouillon de la release (snapshot = version courante v2)
    const preview = await app.request(`/api/v1/render/demo/resolve?path=/article/a&releaseId=${release.id}`, { headers: { 'x-preview-token': 'tok' } })
    assert.equal(preview.status, 200)
    const body = (await preview.json()) as { entity?: { data: { titre: string } } }
    assert.equal(body.entity?.data.titre, 'Version A v2')
    // publish via route
    const pub = await app.request(`/api/v1/admin/sites/demo/releases/${release.id}/publish`, { method: 'POST' })
    assert.equal(pub.status, 200)
    const pubBody = (await pub.json()) as { release: { status: string }; published: string[] }
    assert.equal(pubBody.release.status, 'published')
    assert.ok(pubBody.published.includes(docA.id))
    // doc publié avec le snapshot
    const after = await service.documents(site.id, 'article').findOne('a')
    assert.equal(after?.data.titre, 'Version A v2')
    // rollback
    const rb = await app.request(`/api/v1/admin/sites/demo/releases/${release.id}/rollback`, { method: 'POST' })
    assert.equal(rb.status, 200)
    // schedule → enqueue
    const sch = await app.request(`/api/v1/admin/sites/demo/releases/${release.id}/schedule`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scheduledAt: new Date(Date.now() + 60_000).toISOString() }) })
    assert.equal(sch.status, 200)
    assert.equal(enqueued.length, 1)
    assert.equal(enqueued[0].name, 'release.publish')
    // erreur : release vide → 400
    const empty = await app.request('/api/v1/admin/sites/demo/releases', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Vide' }) })
    const emptyId = ((await empty.json()) as { id: string }).id
    const empty2 = await app.request('/api/v1/admin/sites/demo/releases', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Vide 2' }) })
    const emptyId2 = ((await empty2.json()) as { id: string }).id
    await assert.rejects(publishRelease({ releases, docStore }, emptyId2), (e) => e instanceof ApiError && e.code === 'RELEASE_EMPTY')
  })
})
