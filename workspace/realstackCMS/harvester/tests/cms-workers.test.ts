import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { imageSize } from '../src/core/image-size.js'
import { linkChildren, upsertDocument, type CmsSinkStore } from '../src/core/cms-sink.js'
import { processMediaJob, type MediaProcessorDeps } from '../src/workers/media-processor.worker.js'
import { runScheduledPublish, type ScheduledPublishDeps } from '../src/workers/scheduled-publish.worker.js'
import { runWebhookDelivery, retryDelayMs, type WebhookDeliverDeps, type WebhookDeliverPayload } from '../src/core/webhook-delivery.js'

function pngBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(33)
  buf.write('\x89PNG\r\n\x1a\n', 0, 'binary')
  buf.write('IHDR', 12, 'ascii')
  buf.writeUInt32BE(width, 16)
  buf.writeUInt32BE(height, 20)
  return buf
}

function gifBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(24)
  buf.write('GIF89a', 0, 'ascii')
  buf.writeUInt16LE(width, 6)
  buf.writeUInt16LE(height, 8)
  return buf
}

describe('image-size', () => {
  it('lit PNG, GIF et JPEG (marqueurs SOF)', () => {
    assert.deepEqual(imageSize(pngBuffer(640, 480)), { width: 640, height: 480 })
    assert.deepEqual(imageSize(gifBuffer(320, 200)), { width: 320, height: 200 })
    const jpeg = Buffer.alloc(64)
    jpeg[0] = 0xff
    jpeg[1] = 0xd8
    jpeg[2] = 0xff
    jpeg[3] = 0xe0
    jpeg.writeUInt16BE(16, 4)
    jpeg[20] = 0xff
    jpeg[21] = 0xc0
    jpeg.writeUInt16BE(17, 22)
    jpeg.writeUInt16BE(1080, 25)
    jpeg.writeUInt16BE(1920, 27)
    assert.deepEqual(imageSize(jpeg), { width: 1920, height: 1080 })
    assert.deepEqual(imageSize(Buffer.alloc(4)), { width: null, height: null })
  })
})

describe('media-processor worker (logique pure)', () => {
  it('met \u00e0 jour dimensions + variantes, ignore un m\u00e9dia supprim\u00e9 (idempotent)', async () => {
    const updates: { mediaId: string; patch: { width: number | null } }[] = []
    const deps: MediaProcessorDeps = {
      readFileBytes: async () => pngBuffer(800, 600),
      findMedia: async (id) => (id === 'gone' ? { id, storageKey: 'k', deletedAt: new Date(), variants: {} } : { id, storageKey: 'k.png', deletedAt: null, variants: {} }),
      updateMedia: async (mediaId, patch) => {
        updates.push({ mediaId, patch })
      },
    }
    await processMediaJob(deps, { mediaId: 'm1' })
    assert.equal(updates.length, 1)
    assert.equal(updates[0].patch.width, 800)
    await processMediaJob(deps, { mediaId: 'gone' })
    assert.equal(updates.length, 1, 'm\u00e9dia supprim\u00e9 ignor\u00e9')
  })
})

describe('scheduled-publish worker (logique pure)', () => {
  it('publie uniquement si toujours scheduled et non supprim\u00e9, avec r\u00e9vision system', async () => {
    const events: string[] = []
    const makeDeps = (status: string, deleted = false): ScheduledPublishDeps => ({
      findDoc: async () => ({ id: 'd1', status, deletedAt: deleted ? new Date() : null, version: 2, data: { titre: 'X' } }),
      publish: async () => events.push('publish'),
      addRevision: async (rev) => events.push(`rev:${rev.version}:${rev.status}`),
      onPublished: async () => events.push('invalidate'),
    })
    await runScheduledPublish(makeDeps('scheduled'), { docId: 'd1', siteId: 's1' })
    assert.deepEqual(events, ['publish', 'rev:3:published', 'invalidate'])
    events.length = 0
    await runScheduledPublish(makeDeps('published'), { docId: 'd1', siteId: 's1' })
    await runScheduledPublish(makeDeps('scheduled', true), { docId: 'd1', siteId: 's1' })
    assert.deepEqual(events, [], 'aucun effet si d\u00e9j\u00e0 publi\u00e9 ou supprim\u00e9')
  })

  it('unpublish programm\u00e9 repasse en draft avec r\u00e9vision, et ne touche pas un brouillon', async () => {
    const events: string[] = []
    const makeDeps = (status: string): ScheduledPublishDeps => ({
      findDoc: async () => ({ id: 'd1', status, deletedAt: null, version: 4, data: {} }),
      publish: async () => events.push('publish'),
      unpublish: async () => events.push('unpublish'),
      addRevision: async (rev) => events.push(`rev:${rev.status}`),
    })
    await runScheduledPublish(makeDeps('published'), { docId: 'd1', siteId: 's1', action: 'unpublish' })
    assert.deepEqual(events, ['unpublish', 'rev:draft'])
    events.length = 0
    await runScheduledPublish(makeDeps('draft'), { docId: 'd1', siteId: 's1', action: 'unpublish' })
    assert.deepEqual(events, [])
  })
})

describe('webhook-deliver worker (logique pure)', () => {
  const makePayload = (attempt: number): WebhookDeliverPayload => ({
    webhookId: 'wh1',
    event: { type: 'document.published', siteId: 's1', documentId: 'd1', occurredAt: new Date().toISOString() },
    attempt,
  })

  it('livre sign\u00e9 (HMAC v\u00e9rifiable) et journalise, retry si HTTP 500 et attempt < 5', async () => {
    const deliveries: { statusCode: number | null; delivered: boolean; attempt: number }[] = []
    const retries: number[] = []
    let captured: { sig: string; body: string } | null = null
    const deps: WebhookDeliverDeps = {
      findWebhook: async () => ({ id: 'wh1', url: 'https://hooks.example.com/h', secret: 'whsec_x', enabled: true, headersJson: {} }),
      recordDelivery: async (d) => { deliveries.push({ statusCode: d.statusCode, delivered: d.delivered, attempt: d.attempt }) },
      fetchImpl: (async (_url: unknown, init?: RequestInit) => {
        captured = { sig: (init?.headers as Record<string, string>)['x-realstack-signature'], body: String(init?.body) }
        return new Response('err', { status: 500 })
      }) as typeof fetch,
      enqueueRetry: async (_p, next) => { retries.push(next) },
    }
    await runWebhookDelivery(deps, makePayload(2))
    assert.equal(deliveries.length, 1)
    assert.deepEqual(deliveries[0], { statusCode: 500, delivered: false, attempt: 2 })
    assert.deepEqual(retries, [3])
    assert.ok(captured)
    const { createHmac, timingSafeEqual } = await import('node:crypto')
    const t = Number(captured!.sig.split(',')[0].slice(2))
    const expected = createHmac('sha256', 'whsec_x').update(`${t}.${captured!.body}`).digest('hex')
    assert.ok(timingSafeEqual(Buffer.from(captured!.sig.split('=')[2]), Buffer.from(expected)))
  })

  it('\u00e9chec d\u00e9finitif (attempt = 5, HTTP 500) \u2192 entr\u00e9e DLQ, aucun retry', async () => {
    const dlq: { refId: string; attempts: number; lastError: string | null }[] = []
    const retries: number[] = []
    const deps: WebhookDeliverDeps = {
      findWebhook: async () => ({ id: 'wh1', url: 'https://x.example', secret: 's', enabled: true, headersJson: {} }),
      recordDelivery: async () => {},
      fetchImpl: (async () => new Response('err', { status: 500 })) as typeof fetch,
      enqueueRetry: async (_p, next) => { retries.push(next) },
      recordDlq: async (input) => { dlq.push({ refId: input.refId, attempts: input.attempts, lastError: input.lastError }) },
    }
    await runWebhookDelivery(deps, makePayload(5))
    assert.deepEqual(retries, [])
    assert.equal(dlq.length, 1)
    assert.equal(dlq[0].refId, 'wh1')
    assert.equal(dlq[0].attempts, 5)
    assert.equal(dlq[0].lastError, 'HTTP 500')
  })

  it('\u00e9chec r\u00e9seau d\u00e9finitif (exception) \u2192 entr\u00e9e DLQ avec message', async () => {
    const dlq: string[] = []
    const deps: WebhookDeliverDeps = {
      findWebhook: async () => ({ id: 'wh2', url: 'https://x.example', secret: 's', enabled: true, headersJson: {} }),
      recordDelivery: async () => {},
      fetchImpl: (async () => { throw new Error('ECONNREFUSED') }) as typeof fetch,
      recordDlq: async (input) => { dlq.push(input.lastError ?? '') },
    }
    await runWebhookDelivery(deps, makePayload(5))
    assert.deepEqual(dlq, ['ECONNREFUSED'])
  })

  it('ne retry pas au-del\u00e0 de 5 tentatives et ignore un webhook d\u00e9sactiv\u00e9', async () => {
    const retries: number[] = []
    const deps = (enabled: boolean): WebhookDeliverDeps => ({
      findWebhook: async () => ({ id: 'wh1', url: 'https://x.example', secret: 's', enabled, headersJson: {} }),
      recordDelivery: async () => {},
      fetchImpl: (async () => new Response('err', { status: 500 })) as typeof fetch,
      enqueueRetry: async (_p, next) => { retries.push(next) },
    })
    await runWebhookDelivery(deps(true), makePayload(6))
    await runWebhookDelivery(deps(false), makePayload(1))
    assert.deepEqual(retries, [])
    assert.equal(retryDelayMs(1), 30_000)
    assert.equal(retryDelayMs(5), 480_000)
    assert.equal(retryDelayMs(9), 15 * 60_000)
  })
})

describe('cms-sink', () => {
  it('upsert idempotent par (site, entity, source, externalId) + linkChildren', async () => {
    const docs = new Map<string, { id: string; data: unknown }>()
    const links: { sourceDocId: string; fieldName: string; targetDocId: string }[] = []
    let seq = 0
    const store: CmsSinkStore = {
      findByExternal: async (input) => [...docs.values()].find((d) => d.id === `${input.externalSource}:${input.externalId}`) ?? null,
      insertDoc: async (input) => {
        seq += 1
        const id = `${input.externalSource}:${input.externalId}`
        docs.set(id, { id, data: input.data })
        return { id }
      },
      updateDoc: async (id, patch) => {
        docs.set(id, { id, data: patch.data })
      },
      link: async (entry) => {
        links.push(entry)
      },
    }
    const input = { siteId: 's1', entityUid: 'place', externalSource: 'osm', externalId: '42', data: { nom: 'A' } }
    const first = await upsertDocument(store, input)
    const second = await upsertDocument(store, { ...input, data: { nom: 'B' } })
    assert.equal(first.created, true)
    assert.equal(second.created, false)
    assert.equal(second.id, first.id)
    assert.equal(docs.size, 1, 'pas de doublon')
    await linkChildren(store, { siteId: 's1', sourceDocId: first.id, sourceEntityUid: 'place' }, 'photos', [
      { targetDocId: 'p1', targetEntityUid: 'photo' },
      { targetDocId: 'p2', targetEntityUid: 'photo' },
    ])
    assert.equal(links.length, 2)
    assert.equal(links[1].position ?? 1, 1)
  })
})
