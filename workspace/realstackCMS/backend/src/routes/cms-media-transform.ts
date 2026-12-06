import { Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../lib/errors.js'
import { allowAllAuthorizer, type Authorizer } from '../cms/auth/authorizer.js'
import type { SiteStore } from '../cms/admin/site-store.js'
import type { MediaStore } from '../cms/media/media-repo.js'
import type { StorageDriver } from '../cms/media/storage-driver.js'
import { hashParams, readVariant, variantPathFor, writeVariant } from '../cms/media/variant-cache.js'
import { resolveTransform, transformBuffer, type TransformParams } from '../cms/media/media-transformer.js'
import type { Sharp } from 'sharp'

const FocalSchema = z.object({
  focalX: z.number().min(0).max(1),
  focalY: z.number().min(0).max(1),
})

const EXT_BY_FORMAT = { webp: '.webp', avif: '.avif', jpeg: '.jpg', png: '.png' } as const
const IMMUTABLE = 'public, max-age=31536000, immutable'

export interface MediaTransformDeps {
  sites: SiteStore
  media: MediaStore
  storage: StorageDriver
  sharpImpl?: (buf: Buffer) => Sharp
  authorizer?: Authorizer
}

/** Transformations d'images à la volée (presets + cache de variantes) et point focal. */
export function createMediaTransformRouter(deps: MediaTransformDeps): Hono {
  const router = new Hono()
  const auth = deps.authorizer ?? allowAllAuthorizer

  router.get('/api/v1/cms/:siteSlug/media/:mediaId/transform', async (c) => {
    const found = await deps.media.findById(c.req.param('mediaId'))
    if (!found) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Média introuvable.')
    if (!found.mimeType.startsWith('image/') || found.mimeType === 'image/svg+xml') {
      throw new ApiError(400, 'NOT_AN_IMAGE', 'Transformation réservée aux images raster.')
    }
    let params: TransformParams
    try {
      params = resolveTransform(c.req.query())
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(400, 'TRANSFORM_INVALID', 'Paramètres de transformation invalides.')
    }
    const hash = hashParams(params)
    const variantPath = variantPathFor(found.storageKey, hash, EXT_BY_FORMAT[params.format])
    const cached = await readVariant(variantPath)
    if (cached) {
      return c.body(cached as never, 200, { 'content-type': `image/${params.format}`, 'cache-control': IMMUTABLE, 'x-cache': 'hit' })
    }
    const original = await deps.storage.get(found.storageKey)
    const out = await transformBuffer(original, params, { x: found.focalX, y: found.focalY }, deps.sharpImpl)
    await writeVariant(variantPath, out.buffer)
    return c.body(out.buffer as never, 200, {
      'content-type': out.mimeType,
      'cache-control': IMMUTABLE,
      'x-cache': 'miss',
      'x-variant': `${out.width}x${out.height}`,
    })
  })

  router.patch('/api/v1/cms/:siteSlug/media/:mediaId/focal', async (c) => {
    await auth.authorize(c, 'media:write')
    const found = await deps.media.findById(c.req.param('mediaId'))
    if (!found) throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Média introuvable.')
    const input = FocalSchema.parse(await c.req.json().catch(() => ({})))
    return c.json(await deps.media.updateFocal(found.id, input.focalX, input.focalY))
  })

  return router
}
