import type { Sharp } from 'sharp'
import { z } from 'zod'
import { ApiError } from '../../lib/errors.js'

export const MAX_DIM = 4096

export const TransformQuerySchema = z.object({
  w: z.coerce.number().int().min(1).max(MAX_DIM).optional(),
  h: z.coerce.number().int().min(1).max(MAX_DIM).optional(),
  fit: z.enum(['cover', 'contain', 'fill']).optional(),
  format: z.enum(['webp', 'avif', 'jpeg', 'png']).optional(),
  q: z.coerce.number().int().min(1).max(100).optional(),
  blur: z.coerce.number().min(0).max(100).optional(),
  preset: z.string().max(40).optional(),
})

export interface TransformParams {
  w?: number
  h?: number
  fit: 'cover' | 'contain' | 'fill'
  format: 'webp' | 'avif' | 'jpeg' | 'png'
  q: number
  blur: number
}

/** Presets nommés (évite la génération infinie de variantes arbitraires). */
export const MEDIA_PRESETS: Record<string, Partial<TransformParams>> = {
  thumb: { w: 160, h: 160, fit: 'cover', format: 'webp', q: 70 },
  thumbnail: { w: 320, h: 320, fit: 'cover', format: 'webp', q: 75 },
  hero: { w: 1920, h: 800, fit: 'cover', format: 'webp', q: 82 },
  webp: { w: 1200, fit: 'contain', format: 'webp', q: 80 },
  placeholder: { w: 32, h: 32, fit: 'cover', format: 'webp', q: 30, blur: 8 },
  web_hero: { w: 1920, fit: 'cover', format: 'webp', q: 80 },
  expo_card_2x: { w: 750, h: 500, fit: 'cover', format: 'webp', q: 80 },
  expo_card_3x: { w: 1125, h: 750, fit: 'cover', format: 'webp', q: 80 },
}
export const TRANSFORM_PRESETS = [
  { id: 'thumbnail', label: 'Thumbnail', width: 320, height: 320, format: 'webp', fit: 'cover' },
  { id: 'hero', label: 'Hero', width: 1920, height: 800, format: 'webp', fit: 'cover' },
  { id: 'webp', label: 'WebP', width: 1200, format: 'webp', fit: 'contain' },
]

/** Fusion preset + query (query prioritaire) ; exige au moins une dimension. */
export function resolveTransform(query: Record<string, unknown>): TransformParams {
  const { preset, ...rest } = TransformQuerySchema.parse(query)
  const presetParams = preset ? MEDIA_PRESETS[preset] : undefined
  if (preset && !presetParams) throw new ApiError(400, 'PRESET_UNKNOWN', `Preset inconnu : ${preset}.`)
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Partial<TransformParams>
  const merged: TransformParams = { fit: 'cover', format: 'webp', q: 80, blur: 0, ...presetParams, ...defined }
  if (!merged.w && !merged.h) throw new ApiError(400, 'DIMENSION_REQUIRED', 'w et/ou h requis (ou un preset avec dimensions).')
  return merged
}

export interface TransformResult {
  buffer: Buffer
  mimeType: string
  width: number
  height: number
}

/** Transforme une image (sharp) ; en cover, recadrage focalisé centré sur (focal.x, focal.y) normalisé 0..1. */
export async function transformBuffer(
  input: Buffer,
  params: TransformParams,
  focal: { x: number; y: number },
  sharpImpl?: (buf: Buffer) => Sharp
): Promise<TransformResult> {
  const sharpFn = sharpImpl ?? (await import('sharp')).default
  const pipeline = sharpFn(input)
  const meta = await pipeline.metadata()
  const srcW = meta.width ?? 0
  const srcH = meta.height ?? 0
  if (srcW > 0 && srcH > 0 && params.w && params.h && params.fit === 'cover') {
    const targetRatio = params.w / params.h
    const srcRatio = srcW / srcH
    let rw: number
    let rh: number
    if (srcRatio > targetRatio) {
      rh = srcH
      rw = Math.min(srcW, Math.round(srcH * targetRatio))
    } else {
      rw = srcW
      rh = Math.min(srcH, Math.round(srcW / targetRatio))
    }
    const left = Math.min(Math.max(Math.round(focal.x * (srcW - rw)), 0), srcW - rw)
    const top = Math.min(Math.max(Math.round(focal.y * (srcH - rh)), 0), srcH - rh)
    pipeline.extract({ left, top, width: rw, height: rh })
  }
  const sharpFit = params.fit === 'contain' ? 'inside' : params.fit
  pipeline.resize(params.w ?? null, params.h ?? null, { fit: sharpFit, withoutEnlargement: true })
  if (params.blur > 0) pipeline.blur(Math.min(params.blur / 10, 10))
  pipeline.toFormat(params.format, { quality: params.q })
  const out = await pipeline.toBuffer({ resolveWithObject: true })
  return { buffer: out.data, mimeType: `image/${params.format}`, width: out.info.width, height: out.info.height }
}
