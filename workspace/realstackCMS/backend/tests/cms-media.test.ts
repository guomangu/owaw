import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { safeResolve, storageKeyFor } from '../src/cms/media/media-storage.js'
import { uploadMedia, MAX_MEDIA_BYTES } from '../src/cms/media/media-service.js'
import type { MediaRecord } from '../src/cms/media/media-repo.js'
import { createMemoryMediaStore } from './helpers/memory-media-store.js'
import { createMemoryStores } from './helpers/memory-stores.js'

describe('Phase 5 — médias (stockage + service + routes)', () => {
  it('safeResolve bloque le path traversal, storageKey n\u2019utilise jamais le nom d\u2019origine', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'media-'))
    process.env.CMS_MEDIA_DIR = dir
    try {
      assert.throws(() => safeResolve('../../etc/passwd'), /PATH_TRAVERSAL/)
      assert.throws(() => safeResolve('/etc/passwd'), /PATH_TRAVERSAL/)
      const key = storageKeyFor('image/png', 'photo été!.png')
      assert.match(key, /^[0-9a-f-]{36}\.png$/)
      assert.ok(safeResolve(key).startsWith(dir))
    } finally {
      delete process.env.CMS_MEDIA_DIR
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('upload accepte une image, rejette MIME non autoris\u00e9 (400) et fichier trop gros (413), enqueue le job', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'media-'))
    process.env.CMS_MEDIA_DIR = dir
    try {
      const media = createMemoryMediaStore()
      const enqueued: string[] = []
      const deps = { media, enqueueProcess: async (id: string) => void enqueued.push(id) }
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)])
      const record = await uploadMedia(deps, { siteId: 's1', filename: 'a.png', mimeType: 'image/png', buffer: png })
      assert.equal(record.mimeType, 'image/png')
      assert.deepEqual(enqueued, [record.id])

      await assert.rejects(
        () => uploadMedia(deps, { siteId: 's1', filename: 'evil.exe', mimeType: 'application/x-msdownload', buffer: png }),
        (err: unknown) => (err as { status: number; code: string }).status === 400 && (err as { code: string }).code === 'UNSUPPORTED_MIME'
      )
      await assert.rejects(
        () => uploadMedia(deps, { siteId: 's1', filename: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(MAX_MEDIA_BYTES + 1) }),
        (err: unknown) => (err as { status: number; code: string }).status === 413
      )
    } finally {
      delete process.env.CMS_MEDIA_DIR
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('routes HTTP : POST multipart 201, GET fiche, DELETE soft-delete', async () => {
    const stores = createMemoryStores()
    const media = createMemoryMediaStore()
    const site = await stores.sites.create({ slug: 'demo', name: 'D' })
    const app = createApp({ media: { sites: stores.sites, media } })

    const form = new FormData()
    form.append('file', new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])], 'x.png', { type: 'image/png' }))
    const up = await app.request('/api/v1/cms/demo/media', { method: 'POST', body: form })
    assert.equal(up.status, 201)
    const record = (await up.json()) as MediaRecord
    assert.ok(record.id)

    const get = await app.request(`/api/v1/cms/demo/media/${record.id}`)
    assert.equal(get.status, 200)

    const del = await app.request(`/api/v1/cms/demo/media/${record.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
    const gone = await app.request(`/api/v1/cms/demo/media/${record.id}`)
    assert.equal(gone.status, 404)
    void site
  })
})
