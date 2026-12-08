import { Hono } from 'hono'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { MediaStore } from '../cms/media/media-repo.js'
import { uploadMedia } from '../cms/media/media-service.js'
import { LocalDiskDriver } from '../cms/media/storage-local.js'
import type { StorageDriver } from '../cms/media/storage-driver.js'
import { createMediaTransformRouter } from './cms-media-transform.js'
import type { Sharp } from 'sharp'
import { ApiError } from '../lib/errors.js'
import { resolveTransform, transformBuffer } from '../cms/media/media-transformer.js'

export interface CmsMediaDeps {
  sites: SiteStore
  media: MediaStore
  storage?: StorageDriver
  sharpImpl?: (buf: Buffer) => Sharp
  enqueueProcess?: (mediaId: string) => Promise<void>
  authorizer?: Authorizer
}

/** M\u00e9dias : upload multipart s\u00e9curis\u00e9, lecture, soft-delete, fichier brut. */
export function createCmsMediaRouter(deps: CmsMediaDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer
  const storage = deps.storage ?? new LocalDiskDriver()

  async function siteId(c: { req: { param: (k: string) => string } }): Promise<string> {
    const site = await deps.sites.findBySlug(c.req.param('siteSlug'))
    if (!site) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
    return site.id
  }

  router.post('/api/v1/cms/:siteSlug/media', async (c) => {
    await auth.authorize(c, 'media:write')
    const sid = await siteId(c)
    const body = await c.req.parseBody()
    const file = body.file
    if (!file || !(file instanceof File)) throw new ApiError(400, 'FILE_REQUIRED', 'Champ "file" (multipart) requis.')
    const buffer = Buffer.from(await file.arrayBuffer())
    const record = await uploadMedia(
      { media: deps.media, storage, enqueueProcess: deps.enqueueProcess },
      { siteId: sid, filename: file.name || 'file', mimeType: file.type || 'application/octet-stream', buffer, altText: String(body.alt ?? '') }
    )
    return c.json(record, 201)
  })

  router.get('/api/v1/cms/:siteSlug/media', async (c) => {
    await auth.authorize(c, 'media:read')
    const sid = await siteId(c)
    const limit = Math.min(Math.max(1, Number(c.req.query('limit')) || 100), 200)
    const items = await deps.media.listBySite(sid, limit)
    return c.json({ items, total: items.length })
  })

  router.get('/api/v1/cms/:siteSlug/media/:mediaId', async (c) => {
    await auth.authorize(c, 'media:read')
    const sid = await siteId(c)
    const found = await deps.media.findById(c.req.param('mediaId'))
    if (!found || found.siteId !== sid) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'M\u00e9dia introuvable.')
    return c.json(found)
  })

  router.delete('/api/v1/cms/:siteSlug/media/:mediaId', async (c) => {
    await auth.authorize(c, 'media:write')
    const found = await deps.media.findById(c.req.param('mediaId'))
    if (!found) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'M\u00e9dia introuvable.')
    if (found.siteId !== await siteId(c)) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'M\u00e9dia introuvable.')
    await deps.media.softDelete(found.id)
    await storage.delete(found.storageKey)
    return c.json({ id: found.id, deleted: true })
  })

  router.get('/api/v1/media/:key', async (c) => {
    const record = await deps.media.findByStorageKey(c.req.param('key'))
    if (!record) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Fichier introuvable.')
    const buffer = await storage.get(record.storageKey), query=c.req.query()
    if(query.preset||query.w||query.h){if(!record.mimeType.startsWith('image/')||record.mimeType==='image/svg+xml')throw new ApiError(400,'NOT_AN_IMAGE','Transformation réservée aux images raster.');const params=resolveTransform(query),out=await transformBuffer(buffer,params,{x:record.focalX,y:record.focalY},deps.sharpImpl);return c.body(out.buffer as never,200,{'content-type':out.mimeType,'cache-control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'"})}
    const headers: Record<string, string> = { "content-type": record.mimeType, "cache-control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" }
    if (record.mimeType === 'image/svg+xml') headers['Content-Disposition'] = 'attachment'
    return c.body(buffer as never, 200, headers)
  })

  router.route('/', createMediaTransformRouter({ sites: deps.sites, media: deps.media, storage, sharpImpl: deps.sharpImpl, authorizer: deps.authorizer }))
  return router
}
