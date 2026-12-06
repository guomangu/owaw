import type { Context } from 'hono'
import { z } from 'zod'
import { ApiError } from '../../lib/errors.js'
import type { DocumentQuery } from './document.types.js'

const NearSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusKm: z.number().min(0.1).max(500),
})

export const QueryBodySchema = z.object({
  filters: z.record(z.string(), z.unknown()).optional(),
  sort: z.union([z.string(), z.array(z.string())]).optional(),
  limit: z.number().int().min(1).max(100_000).optional(),
  offset: z.number().int().min(0).max(1_000_000).optional(),
  cursor: z.string().max(200).optional(),
  fields: z.array(z.string().max(64)).optional(),
  populate: z.union([z.array(z.string().max(64)), z.record(z.string(), z.unknown())]).optional(),
  status: z.enum(['draft', 'review', 'in_review', 'approved', 'scheduled', 'published', 'archived', 'all']).optional(),
  locale: z.string().max(10).optional(),
  q: z.string().max(200).optional(),
  near: NearSchema.optional(),
})

export const WriteBodySchema = z.object({
  data: z.record(z.string(), z.unknown()).default({}),
  relations: z.record(z.string(), z.union([z.string(), z.array(z.string()), z.null(), z.object({ connect: z.array(z.string()).optional(), disconnect: z.array(z.string()).optional(), set: z.array(z.string()).optional() })])).optional(),
  slug: z.string().max(160).nullable().optional(),
  locale: z.string().max(10).optional(),
  status: z.enum(['draft', 'review', 'in_review', 'approved', 'scheduled', 'published', 'archived']).optional(),
})

export const PublishBodySchema = z.object({ scheduledAt: z.string().datetime().optional(), scheduledUnpublishAt: z.string().datetime().optional() })

/** Parse un param\u00e8tre de query JSON (400 si invalide). */
export function parseJsonParam<T>(raw: string | undefined, name: string): T | undefined {
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    throw new ApiError(400, 'INVALID_QUERY_PARAM', `Param\u00e8tre "${name}" : JSON invalide.`)
  }
}

/** Construit une DocumentQuery depuis les query params GET. */
export function queryFromSearch(c: Context): DocumentQuery {
  const q = (k: string) => c.req.query(k)
  return {
    filters: parseJsonParam<Record<string, unknown>>(q('filters'), 'filters'),
    populate: parseJsonParam<DocumentQuery['populate']>(q('populate'), 'populate'),
    sort: q('sort') ?? undefined,
    limit: q('limit') ? Number(q('limit')) : undefined,
    offset: q('offset') ? Number(q('offset')) : undefined,
    cursor: q('cursor') ?? undefined,
    fields: q('fields')?.split(',').filter(Boolean),
    status: q('status') as DocumentQuery['status'],
    locale: q('locale') ?? undefined,
    q: q('q') ?? undefined,
    near: q('lat') && q('lng') ? { lat: Number(q('lat')), lng: Number(q('lng')), radiusKm: Number(q('radiusKm') ?? 25) } : undefined,
  }
}
