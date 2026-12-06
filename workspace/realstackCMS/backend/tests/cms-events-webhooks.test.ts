import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import type { CmsEvent } from '../src/cms/events/event-bus.js'
import { isPublicIp, assertPublicHttpUrl } from '../src/cms/webhooks/ssrf-guard.js'
import { signWebhookPayload, verifyWebhookSignature } from '../src/cms/webhooks/webhook-signer.js'
import { dispatchEvent, matchWebhooks, retryDelayMs } from '../src/cms/webhooks/webhook-service.js'
import { ApiError } from '../src/lib/errors.js'
import { createMemoryWebhookStore } from './helpers/memory-webhook-store.js'
import { createMemoryStores } from './helpers/memory-stores.js'

describe('event bus', () => {
  it('émet vers les abonnés du type et du wildcard, capture les erreurs, unsubscribe fonctionne', async () => {
    const bus = createEventBus()
    const seen: string[] = []
    const off = bus.on('document.created', (e) => { seen.push(`typed:${e.type}:${e.documentId}`) })
    bus.on('*', (e) => { seen.push(`wild:${e.type}`) })
    bus.on('document.created', () => { throw new Error('boom') })
    const event = await bus.emit({ type: 'document.created', siteId: 's1', documentId: 'd1' })
    assert.ok(event.occurredAt)
    assert.deepEqual(seen.sort(), ['typed:document.created:d1', 'wild:document.created'])
    off()
    await bus.emit({ type: 'document.created', siteId: 's1' })
    assert.equal(bus.handlerCount('document.created'), 2) // wildcard + handler en erreur restants
  })
})

describe('signature HMAC webhooks', () => {
  it('signe/vérifie, refuse un mauvais secret, un payload altéré et un timestamp trop vieux', () => {
    const body = JSON.stringify({ hello: 'world' })
    const sig = signWebhookPayload('secret-1', body, 1_000_000)
    assert.ok(verifyWebhookSignature('secret-1', sig, body, 300, 1_000_050))
    assert.equal(verifyWebhookSignature('autre', sig, body, 300, 1_000_050), false)
    assert.equal(verifyWebhookSignature('secret-1', sig, body + 'x', 300, 1_000_050), false)
    assert.equal(verifyWebhookSignature('secret-1', sig, body, 10, 1_000_000 + 999), false)
  })
})

describe('garde SSRF', () => {
  it('bloque IP privées littérales et hôtes résolvant en privé, accepte une IP publique', async () => {
    assert.equal(isPublicIp('8.8.8.8'), true)
    for (const bad of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.5', '172.16.0.9', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '0.0.0.0']) {
      assert.equal(isPublicIp(bad), false, bad)
    }
    await assert.rejects(() => assertPublicHttpUrl('http://127.0.0.1/x'), (e: unknown) => e instanceof ApiError && e.code === 'SSRF_BLOCKED')
    await assert.rejects(() => assertPublicHttpUrl('http://169.254.169.254/latest/meta-data'), (e: unknown) => e instanceof ApiError && e.code === 'SSRF_BLOCKED')
    await assert.rejects(() => assertPublicHttpUrl('file:///etc/passwd'), (e: unknown) => e instanceof ApiError && e.code === 'INVALID_URL_PROTOCOL')
    await assert.rejects(
      () => assertPublicHttpUrl('http://interne.local/', { resolver: { resolve4: async () => ['10.0.0.8'] } }),
      (e: unknown) => e instanceof ApiError && e.code === 'SSRF_BLOCKED'
    )
    const url = await assertPublicHttpUrl('https://hooks.example.com/x', { resolver: { resolve4: async () => ['93.184.216.34'] } })
    assert.equal(url.hostname, 'hooks.example.com')
    await assert.rejects(
      () => assertPublicHttpUrl('http://rien.local/', { resolver: { resolve4: async () => { throw new Error('NXDOMAIN') } } }),
      (e: unknown) => e instanceof ApiError && e.code === 'SSRF_UNRESOLVABLE'
    )
  })
})

describe('dispatch webhooks', () => {
  const makeEvent = (siteId: string): CmsEvent => ({ type: 'document.published', siteId, documentId: 'd1', entityUid: 'article', occurredAt: new Date().toISOString() })

  it('matchWebhooks filtre par événement et wildcard', () => {
    const hooks = [
      { events: ['document.published'] },
      { events: ['*'] },
      { events: ['schema.updated'] },
    ] as never[]
    assert.equal(matchWebhooks(hooks, 'document.published').length, 2)
    assert.equal(matchWebhooks(hooks, 'schema.updated').length, 2)
  })

  it('livre avec signature, journalise, et enfile un retry sur HTTP 500', async () => {
    const webhooks = createMemoryWebhookStore()
    const sites = createMemoryStores().sites
    await sites.create({ slug: 'demo', name: 'Démo' })
    const site = (await sites.findBySlug('demo'))!
    await webhooks.create(site.id, { name: 'ci', url: 'https://hooks.example.com/ci', events: ['document.published'], secret: 'whsec_test', enabled: true, headers: {} })
    const event = makeEvent(site.id)

    const calls: { url: string; sig: string | undefined; event: string | undefined; body: unknown }[] = []
    const fetchImpl = (async (url: unknown, init?: RequestInit) => {
      calls.push({ url: String(url), sig: (init?.headers as Record<string, string>)['x-realstack-signature'], event: (init?.headers as Record<string, string>)['x-realstack-event'], body: init?.body })
      return new Response('nope', { status: 500 })
    }) as typeof fetch
    const enqueued: { queue: string; payload: unknown; delay?: number }[] = []
    const enqueue = async (queue: string, _name: string, payload: unknown, opts?: { delay?: number }) => {
      enqueued.push({ queue, payload, delay: opts?.delay })
    }

    const res = await dispatchEvent({ webhooks, fetchImpl, enqueue }, event)
    assert.deepEqual(res, { matched: 1, delivered: 0, retried: 1 })
    const ts = Math.floor(Date.now() / 1000)
    assert.equal(calls.length, 1)
    assert.match(calls[0].sig ?? '', /^t=\d+,v1=[0-9a-f]{64}$/)
    assert.equal(calls[0].event, 'document.published')
    assert.equal(enqueued.length, 1)
    assert.equal(enqueued[0].queue, 'cms-webhook-deliver')
    assert.equal(enqueued[0].delay, retryDelayMs(2))
    assert.equal(webhooks.deliveries.length, 1)
    assert.equal(webhooks.deliveries[0].delivered, false)
    assert.equal(webhooks.deliveries[0].statusCode, 500)

    // signature vérifiable côté récepteur contre le body réellement livré
    assert.ok(verifyWebhookSignature('whsec_test', calls[0].sig ?? '', String(calls[0].body), 300, ts))
    const delivered = JSON.parse(String(calls[0].body)) as { type: string; documentId: string }
    assert.equal(delivered.type, 'document.published')
    assert.equal(delivered.documentId, 'd1')
  })

  it('compte delivered=1 sur HTTP 200 et aucun retry', async () => {
    const webhooks = createMemoryWebhookStore()
    await webhooks.create('s1', { name: 'ok', url: 'https://hooks.example.com/ok', events: ['*'], secret: 'whsec_2', enabled: true, headers: {} })
    const event = makeEvent('s1')
    const fetchImpl = (async () => new Response('ok', { status: 200 })) as typeof fetch
    let enqueued = 0
    const res = await dispatchEvent({ webhooks, fetchImpl, enqueue: async () => { enqueued++ } }, event)
    assert.deepEqual(res, { matched: 1, delivered: 1, retried: 0 })
    assert.equal(enqueued, 0)
    assert.equal(webhooks.deliveries[0].delivered, true)
  })
})

describe('HTTP webhooks admin', () => {
  it('CRUD + test + SSRF sur création (refus 127.0.0.1) + liste deliveries', async () => {
    const stores = createMemoryStores()
    const webhooks = createMemoryWebhookStore()
    const app = createApp({
      adminWebhooks: { sites: stores.sites, webhooks, ipResolver: { resolve4: async () => ['93.184.216.34'] }, fetchImpl: (async () => new Response('ok', { status: 200 })) as typeof fetch, enqueue: async () => {} },
    })
    await stores.sites.create({ slug: 'demo', name: 'Démo' })

    const bad = await app.request('/api/v1/admin/sites/demo/webhooks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'x', url: 'http://127.0.0.1:9000/x', events: ['*'] }),
    })
    assert.equal(bad.status, 400)

    const created = await app.request('/api/v1/admin/sites/demo/webhooks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'ci', url: 'https://hooks.example.com/ci', events: ['document.published'] }),
    })
    assert.equal(created.status, 201)
    const hook = (await created.json()) as { id: string; hasSecret: boolean; secret?: string }
    assert.equal(hook.hasSecret, true)
    assert.equal(hook.secret, undefined) // jamais renvoyé en clair après création

    const list = await app.request('/api/v1/admin/sites/demo/webhooks')
    assert.equal(((await list.json()) as { items: unknown[] }).items.length, 1)

    const test = await app.request(`/api/v1/admin/sites/demo/webhooks/${hook.id}/test`, { method: 'POST' })
    assert.equal(test.status, 200)
    assert.deepEqual(await test.json(), { matched: 0, delivered: 0, retried: 0 }) // pas d'abonnement à webhook.test

    const deliveries = await app.request(`/api/v1/admin/sites/demo/webhooks/${hook.id}/deliveries`)
    assert.equal(deliveries.status, 200)

    const del = await app.request(`/api/v1/admin/sites/demo/webhooks/${hook.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
  })
})
