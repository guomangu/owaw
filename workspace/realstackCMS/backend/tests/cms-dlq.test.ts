import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { getRequestId, logJson, requestIdMiddleware } from '../src/lib/request-id.js'
import { Hono } from 'hono'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryWebhookStore } from './helpers/memory-webhook-store.js'
import { createMemoryDlqStore } from './helpers/memory-dlq-store.js'

async function setup() {
  const stores = createMemoryStores()
  const webhooks = createMemoryWebhookStore()
  const dlq = createMemoryDlqStore()
  const site = await stores.sites.create({ slug: 'demo', name: 'Démo' })
  const enqueued: { queue: string; name: string; payload: unknown }[] = []
  const enqueue = async (queue: string, name: string, payload: unknown) => {
    enqueued.push({ queue, name, payload })
  }
  const app = createApp({ adminWebhooks: { sites: stores.sites, webhooks, enqueue, dlq } })
  return { stores, webhooks, dlq, app, site, enqueued }
}

describe('Phase 2 lot 2.3 — DLQ (D17)', () => {
  it('liste les entrées par site, rejeu webhook (ré-enfile + markReplayed), purge', async () => {
    const { app, dlq, site, enqueued } = await setup()
    const entry = await dlq.record({ siteId: site.id, kind: 'webhook', refId: 'wh1', eventType: 'document.published', payload: { webhookId: 'wh1', event: { type: 'document.published', siteId: site.id }, attempt: 5 }, attempts: 5, lastError: 'HTTP 500' })
    const list = await app.request('/api/v1/admin/sites/demo/dlq')
    assert.equal(list.status, 200)
    assert.equal(((await list.json()) as { items: unknown[] }).items.length, 1)
    const replay = await app.request(`/api/v1/admin/sites/demo/dlq/${entry.id}/replay`, { method: 'POST' })
    assert.equal(replay.status, 200)
    assert.equal(enqueued.length, 1)
    assert.equal(enqueued[0].queue, 'cms-webhook-deliver')
    assert.equal((await dlq.get(entry.id))?.status, 'replayed')
    const listAfter = await app.request('/api/v1/admin/sites/demo/dlq?status=failed')
    assert.equal(((await listAfter.json()) as { items: unknown[] }).items.length, 0)
    const del = await app.request(`/api/v1/admin/sites/demo/dlq/${entry.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
    assert.equal(await dlq.get(entry.id), null)
  })

  it('rejeu job générique + 404 entrée inconnue', async () => {
    const { app, dlq, site, enqueued } = await setup()
    const entry = await dlq.record({ siteId: site.id, kind: 'job', refId: 'job-9', payload: { queue: 'cms-media-process', name: 'process', data: { mediaId: 'm1' } }, attempts: 5, lastError: 'boom' })
    const replay = await app.request(`/api/v1/admin/sites/demo/dlq/${entry.id}/replay`, { method: 'POST' })
    assert.equal(replay.status, 200)
    assert.equal(enqueued[0].queue, 'cms-media-process')
    const missing = await app.request('/api/v1/admin/sites/demo/dlq/nope/replay', { method: 'POST' })
    assert.equal(missing.status, 404)
  })
})

describe('Phase 2 lot 2.3 — requestId & logs structurés (D17)', () => {
  it('middleware : relaie x-request-id reçu, sinon généré + header de réponse', async () => {
    const app = new Hono()
    app.use('*', requestIdMiddleware())
    app.get('/ping', (c) => c.json({ rid: getRequestId() }))
    const withHeader = await app.request('/ping', { headers: { 'x-request-id': 'req-123' } })
    assert.equal(withHeader.headers.get('x-request-id'), 'req-123')
    assert.equal(((await withHeader.json()) as { rid: string }).rid, 'req-123')
    const generated = await app.request('/ping')
    const rid = generated.headers.get('x-request-id') as string
    assert.ok(rid && rid.length === 36)
    assert.equal(((await generated.json()) as { rid: string }).rid, rid)
  })

  it('logJson émet une ligne JSON avec level/ts/requestId', () => {
    const lines: string[] = []
    const orig = console.log
    console.log = (line: string) => void lines.push(line)
    try {
      logJson('info', 'test.log', { a: 1 })
    } finally {
      console.log = orig
    }
    const parsed = JSON.parse(lines[0]) as { level: string; message: string; ts: string; a: number; requestId: unknown }
    assert.equal(parsed.level, 'info')
    assert.equal(parsed.message, 'test.log')
    assert.equal(parsed.a, 1)
    assert.ok(parsed.ts)
    assert.equal(parsed.requestId, null)
  })
})
