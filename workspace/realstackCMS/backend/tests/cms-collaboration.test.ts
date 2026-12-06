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
import type { ActorContext } from '../src/cms/auth/authorizer.js'
import { assertTransition, canTransition, scopeForTransition } from '../src/cms/collaboration/workflow.js'
import { clampLockTtl } from '../src/cms/collaboration/lock-store.js'
import { diffData } from '../src/cms/collaboration/revision-diff.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDocStore } from './helpers/memory-doc-store.js'
import { createMemoryLockStore } from './helpers/memory-lock-store.js'

const ACTOR: ActorContext = { type: 'user', id: 'u1', scopes: ['*'] }

async function setup() {
  const stores = createMemoryStores()
  const docStore = createMemoryDocStore()
  const events = createEventBus()
  const registry = createSchemaRegistry({ load: createSchemaLoader(stores.sites, stores.entities) })
  const schemaService = createSchemaService({ entities: stores.entities, fields: stores.fields, registry })
  const service = createDocumentService({ store: docStore, registry, tagCache: createMemoryTagCache(), events })
  const locks = createMemoryLockStore()
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo' })
  await schemaService.createEntity(site.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
    { name: 'titre', label: 'Titre', fieldType: 'string', required: true },
    { name: 'sku', label: 'SKU', fieldType: 'string' },
  ])
  const app = createApp({
    documents: { sites: stores.sites, service },
    collaboration: { sites: stores.sites, service, docStore, locks, events },
  })
  return { stores, docStore, events, service, locks, site, app }
}

describe('Chantier 9 — workflow de statuts', () => {
  it('matrice de transitions + scope RBAC + clamp TTL', () => {
    assert.ok(canTransition('draft', 'in_review'))
    assert.ok(canTransition('in_review', 'approved'))
    assert.ok(canTransition('approved', 'published'))
    assert.ok(!canTransition('published', 'in_review'))
    assert.equal(scopeForTransition('published'), 'content:publish')
    assert.equal(scopeForTransition('approved'), 'content:review')
    assert.equal(scopeForTransition('draft'), 'content:write')
    assert.throws(() => assertTransition('published', 'in_review'), (e: unknown) => e instanceof ApiError && e.code === 'WORKFLOW_INVALID')
    assert.equal(clampLockTtl(undefined), 30)
    assert.equal(clampLockTtl(999), 120)
    assert.equal(clampLockTtl(1), 5)
  })

  it('route transition : draft -> in_review -> published, transition invalide 409, événement émis', async () => {
    const { service, site, events, app } = await setup()
    const doc = await service.documents(site.id, 'article').create({ data: { titre: 'A', sku: 'S1' }, status: 'draft', slug: 'a' }, ACTOR)
    const seen: string[] = []
    events.on('document.transitioned', (e) => void seen.push(e.type))

    const r1 = await app.request(`/api/v1/cms/demo/article/${doc.id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: 'in_review' }) })
    assert.equal(r1.status, 200)
    assert.equal(((await r1.json()) as { status: string }).status, 'in_review')

    const r2 = await app.request(`/api/v1/cms/demo/article/${doc.id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: 'published' }) })
    assert.equal(r2.status, 200)
    assert.equal(((await r2.json()) as { status: string }).status, 'published')

    const bad = await app.request(`/api/v1/cms/demo/article/${doc.id}/transition`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: 'in_review' }) })
    assert.equal(bad.status, 409)
    assert.deepEqual(seen, ['document.transitioned', 'document.transitioned'])
  })
})

describe('Chantier 9 — verrous souples + présence', () => {
  it('acquire 201, conflit 409 (autre user), heartbeat, release, presence', async () => {
    const { service, site, locks, app } = await setup()
    const doc = await service.documents(site.id, 'article').create({ data: { titre: 'A' }, status: 'draft', slug: 'a' }, ACTOR)

    const l1 = await app.request(`/api/v1/cms/demo/article/${doc.id}/lock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    assert.equal(l1.status, 201)
    const lock = (await l1.json()) as { userId: string; expiresAt: string }
    assert.equal(lock.userId, 'dev')
    assert.ok(new Date(lock.expiresAt).getTime() > Date.now() + 25_000)

    await assert.rejects(
      () => locks.acquire({ docRowId: doc.id, siteId: site.id, userId: 'u2', displayName: 'u2', ttlSec: 30 }),
      (e: unknown) => e instanceof ApiError && e.code === 'LOCK_HELD'
    )
    assert.equal(await locks.heartbeat(doc.id, 'u2', 30), null)
    const hb = await locks.heartbeat(doc.id, 'dev', 60)
    assert.ok(hb && new Date(hb.expiresAt).getTime() > Date.now() + 55_000)

    const hbRoute = await app.request(`/api/v1/cms/demo/article/${doc.id}/lock/heartbeat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    assert.equal(hbRoute.status, 200)

    const pres = await app.request('/api/v1/collaboration/demo/presence')
    assert.equal(pres.status, 200)
    assert.equal(((await pres.json()) as { locks: unknown[] }).locks.length, 1)

    const del = await app.request(`/api/v1/cms/demo/article/${doc.id}/lock`, { method: 'DELETE' })
    assert.deepEqual(await del.json(), { released: true })
    assert.equal((await locks.getActive(doc.id)), null)
  })
})

describe('Chantier 9 — diff et restauration de révisions', () => {
  it('diffData champ par champ + GET diff + POST restore sélectif', async () => {
    assert.deepEqual(diffData({ a: 1, b: 'x' }, { a: 2, b: 'x' }).filter((f) => f.changed), [{ field: 'a', revA: 1, revB: 2, changed: true }])

    const { service, site, app } = await setup()
    const doc = await service.documents(site.id, 'article').create({ data: { titre: 'v1', sku: 'S1' }, status: 'published', slug: 'a' }, ACTOR)
    await service.documents(site.id, 'article').update(doc.id, { data: { titre: 'v2' } }, ACTOR)

    const diff = await app.request(`/api/v1/cms/demo/article/${doc.id}/revisions/1/diff/2`)
    assert.equal(diff.status, 200)
    const body = (await diff.json()) as { changed: number; fields: { field: string; changed: boolean }[] }
    assert.equal(body.changed, 1)
    assert.deepEqual(body.fields.find((f) => f.field === 'titre')?.changed, true)
    assert.deepEqual(body.fields.find((f) => f.field === 'sku')?.changed, false)

    const missing = await app.request(`/api/v1/cms/demo/article/${doc.id}/revisions/1/diff/99`)
    assert.equal(missing.status, 404)

    const restore = await app.request(`/api/v1/cms/demo/article/${doc.id}/revisions/1/restore`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fields: ['titre'] }) })
    assert.equal(restore.status, 200)
    const restored = (await restore.json()) as { data: Record<string, unknown> }
    assert.equal(restored.data.titre, 'v1')
    assert.equal(restored.data.sku, 'S1')
  })
})
