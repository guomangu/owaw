import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { ZodError } from 'zod'
import { createApp } from '../src/app.js'
import { ApiError } from '../src/lib/errors.js'
import { sha256Hex, signRequestV4 } from '../src/cms/media/s3-signer.js'
import { S3CompatibleDriver } from '../src/cms/media/storage-s3.js'
import { LocalDiskDriver } from '../src/cms/media/storage-local.js'
import { hashParams, readVariant, variantPathFor, writeVariant } from '../src/cms/media/variant-cache.js'
import { MEDIA_PRESETS, resolveTransform, transformBuffer } from '../src/cms/media/media-transformer.js'
import { uploadMedia } from '../src/cms/media/media-service.js'
import type { MediaRecord } from '../src/cms/media/media-repo.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryMediaStore } from './helpers/memory-media-store.js'

const CREDS = { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY' }

async function twoTonePng(): Promise<Buffer> {
  const red = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#ff0000' } }).png().toBuffer()
  const blue = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#0000ff' } }).png().toBuffer()
  return sharp({ create: { width: 400, height: 200, channels: 3, background: '#000000' } })
    .composite([
      { input: red, left: 0, top: 0 },
      { input: blue, left: 200, top: 0 },
    ])
    .png()
    .toBuffer()
}

describe('Chantier 7 — signature SigV4', () => {
  it('déterministe, format AWS4-HMAC-SHA256, sensible au payload', () => {
    const url = new URL('https://s3.example.com/bucket/some/key.png')
    const date = new Date('2024-01-02T03:04:05Z')
    const payloadHash = sha256Hex(Buffer.from('hello'))
    const input = { method: 'PUT', url, headers: { 'content-type': 'image/png' }, payloadHash, region: 'us-east-1', date }
    const h1 = signRequestV4(input, CREDS)
    const h2 = signRequestV4(input, CREDS)
    assert.deepEqual(h1, h2)
    assert.equal(h1['x-amz-date'], '20240102T030405Z')
    assert.equal(h1['x-amz-content-sha256'], payloadHash)
    assert.match(
      h1.authorization,
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20240102\/us-east-1\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/
    )
    const h3 = signRequestV4({ ...input, payloadHash: sha256Hex(Buffer.from('other')) }, CREDS)
    assert.notEqual(h1.authorization, h3.authorization)
  })
})

describe('Chantier 7 — S3CompatibleDriver', () => {
  const cfg = { endpoint: 'https://minio.local:9000/', bucket: 'medias', region: 'us-east-1', ...CREDS }

  it('PUT path-style signé, GET renvoie le buffer, 404 -> STORAGE_NOT_FOUND, DELETE ok', async () => {
    const calls: { url: string; method: string; headers: Record<string, string> }[] = []
    const fetchImpl = (async (url: unknown, init: { method: string; headers: Record<string, string> }) => {
      calls.push({ url: String(url), method: init.method, headers: init.headers })
      if (init.method === 'GET') return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
      return new Response(null, { status: 204 })
    }) as typeof fetch
    const driver = new S3CompatibleDriver(cfg, { fetchImpl, now: () => new Date('2024-01-02T03:04:05Z') })
    await driver.put('k1.png', Buffer.from([9]), 'image/png')
    assert.equal(calls[0].url, 'https://minio.local:9000/medias/k1.png')
    assert.match(calls[0].headers.authorization, /^AWS4-HMAC-SHA256 /)
    assert.equal(calls[0].headers['x-amz-content-sha256'], sha256Hex(Buffer.from([9])))
    assert.deepEqual([...(await driver.get('k1.png'))], [1, 2, 3])
    await driver.delete('k1.png')
    assert.equal(calls.at(-1)?.method, 'DELETE')
    const nf = new S3CompatibleDriver(cfg, { fetchImpl: (async () => new Response('nf', { status: 404 })) as typeof fetch })
    await assert.rejects(() => nf.get('nope'), (e: unknown) => (e as { code: string }).code === 'STORAGE_NOT_FOUND')
  })
})

describe('Chantier 7 — transformateur sharp + presets', () => {
  it('resolveTransform fusionne preset et query, valide presets et dimensions', () => {
    const t = resolveTransform({ preset: 'thumb' })
    assert.equal(t.w, MEDIA_PRESETS.thumb.w)
    assert.equal(t.fit, 'cover')
    assert.equal(t.format, 'webp')
    const t2 = resolveTransform({ preset: 'thumb', w: '80', format: 'png' })
    assert.equal(t2.w, 80)
    assert.equal(t2.h, 160)
    assert.equal(t2.format, 'png')
    assert.throws(() => resolveTransform({ preset: 'nope' }), (e: unknown) => e instanceof ApiError && e.code === 'PRESET_UNKNOWN')
    assert.throws(() => resolveTransform({ fit: 'cover' }), (e: unknown) => e instanceof ApiError && e.code === 'DIMENSION_REQUIRED')
    assert.throws(() => resolveTransform({ w: '99999' }), (e: unknown) => e instanceof ZodError)
  })

  it('transformBuffer recadre selon le point focal (cover) et convertit le format', async () => {
    const src = await twoTonePng()
    const params = { w: 100, h: 100, fit: 'cover', format: 'webp', q: 80, blur: 0 } as const
    const left = await transformBuffer(src, params, { x: 0, y: 0.5 })
    const right = await transformBuffer(src, params, { x: 1, y: 0.5 })
    assert.equal(left.width, 100)
    assert.equal(left.height, 100)
    assert.equal(left.mimeType, 'image/webp')
    assert.notDeepEqual(left.buffer, right.buffer)
    const contain = await transformBuffer(src, { w: 50, h: 200, fit: 'contain', format: 'png', q: 80, blur: 0 }, { x: 0.5, y: 0.5 })
    assert.equal(contain.width, 50)
    assert.equal(contain.height, 25)
    assert.equal(contain.mimeType, 'image/png')
  })

  it('variantes mises en cache disque sous CMS_MEDIA_DIR/variants', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'variants-'))
    process.env.CMS_MEDIA_DIR = dir
    try {
      const p1 = { w: 100, h: 100, fit: 'cover', format: 'webp', q: 80, blur: 0 } as const
      assert.equal(hashParams(p1), hashParams({ ...p1 }))
      const file = variantPathFor('abc.png', hashParams(p1), '.webp')
      assert.ok(file.startsWith(path.join(dir, 'variants')))
      assert.equal(await readVariant(file), null)
      await writeVariant(file, Buffer.from([7]))
      assert.deepEqual([...((await readVariant(file)) as Buffer)], [7])
    } finally {
      delete process.env.CMS_MEDIA_DIR
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('Chantier 7 — routes transform + focal', () => {
  it('GET transform (miss puis hit cache, immutable) + PATCH focal 0..1', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'dam-'))
    process.env.CMS_MEDIA_DIR = dir
    try {
      const stores = createMemoryStores()
      await stores.sites.create({ slug: 'demo', name: 'Démo' })
      const media = createMemoryMediaStore()
      let transforms = 0
      const countingSharp = (input: Buffer) => {
        transforms += 1
        return sharp(input)
      }
      const storage = new LocalDiskDriver()
      const app = createApp({ media: { sites: stores.sites, media, storage, sharpImpl: countingSharp } })
      const png = await twoTonePng()
      const record = await uploadMedia({ media, storage }, { siteId: 's1', filename: 'p.png', mimeType: 'image/png', buffer: png })

      const t1 = await app.request(`/api/v1/cms/demo/media/${record.id}/transform?preset=thumb`)
      assert.equal(t1.status, 200)
      assert.match(t1.headers.get('content-type') ?? '', /image\/webp/)
      assert.equal(t1.headers.get('cache-control'), 'public, max-age=31536000, immutable')
      assert.equal(t1.headers.get('x-cache'), 'miss')
      assert.equal(t1.headers.get('x-variant'), '160x160')

      const t2 = await app.request(`/api/v1/cms/demo/media/${record.id}/transform?preset=thumb`)
      assert.equal(t2.status, 200)
      assert.equal(t2.headers.get('x-cache'), 'hit')
      assert.equal(transforms, 1)

      const t3 = await app.request(`/api/v1/cms/demo/media/${record.id}/transform?w=50&h=50&format=png&q=60`)
      assert.equal(t3.status, 200)
      assert.match(t3.headers.get('content-type') ?? '', /image\/png/)

      const bad = await app.request(`/api/v1/cms/demo/media/${record.id}/transform?w=99999`)
      assert.equal(bad.status, 400)
      const noDim = await app.request(`/api/v1/cms/demo/media/${record.id}/transform?fit=cover`)
      assert.equal(noDim.status, 400)
      const missing = await app.request('/api/v1/cms/demo/media/media-999/transform?preset=thumb')
      assert.equal(missing.status, 404)

      const foc = await app.request(`/api/v1/cms/demo/media/${record.id}/focal`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ focalX: 0.25, focalY: 1 }),
      })
      assert.equal(foc.status, 200)
      assert.equal(((await foc.json()) as MediaRecord).focalX, 0.25)
      const badFoc = await app.request(`/api/v1/cms/demo/media/${record.id}/focal`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ focalX: 1.5, focalY: 0 }),
      })
      assert.equal(badFoc.status, 400)
    } finally {
      delete process.env.CMS_MEDIA_DIR
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('Chantier 7 — liste médias (DAM)', () => {
  it('GET /api/v1/cms/:site/media renvoie les médias du site', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'dam-list-'))
    process.env.CMS_MEDIA_DIR = dir
    try {
      const stores = createMemoryStores()
      const site = await stores.sites.create({ slug: 'demo', name: 'D' })
      const media = createMemoryMediaStore()
      const storage = new LocalDiskDriver()
      const app = createApp({ media: { sites: stores.sites, media, storage } })
      const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#000000' } }).png().toBuffer()
      await uploadMedia({ media, storage }, { siteId: site.id, filename: 'a.png', mimeType: 'image/png', buffer: png })
      await uploadMedia({ media, storage }, { siteId: site.id, filename: 'b.png', mimeType: 'image/png', buffer: png })
      const res = await app.request('/api/v1/cms/demo/media?limit=10')
      assert.equal(res.status, 200)
      const body = (await res.json()) as { items: { filename: string }[] }
      assert.equal(body.items.length, 2)
      assert.ok(body.items.some((m) => m.filename === 'a.png'))
    } finally {
      delete process.env.CMS_MEDIA_DIR
      await rm(dir, { recursive: true, force: true })
    }
  })
})
