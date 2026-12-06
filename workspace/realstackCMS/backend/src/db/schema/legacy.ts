/**
 * Tables historiques du stack (cache API externes + entit\u00e9s g\u00e9o normalis\u00e9es).
 * Copi\u00e9 \u00e0 l'identique depuis l'ancien schema.ts monolithique.
 */
import {
  doublePrecision,
  geometry,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

/** Cache brut immuable des r\u00e9ponses externes (r\u00e8gle 8.3). */
export const externalApiCache = pgTable(
  'external_api_cache',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    source: text('source').notNull(),
    cacheKey: text('cache_key').notNull(),
    payload: jsonb('payload').notNull(),
    etag: text('etag'),
    status: text('status').notNull().default('success'),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('external_api_cache_key_idx').on(table.cacheKey),
    index('external_api_cache_source_idx').on(table.source),
  ]
)

/** Entit\u00e9 m\u00e9tier normalis\u00e9e, identifi\u00e9e par (source, external_id). */
export const locations = pgTable(
  'locations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    source: text('source').notNull(),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    geom: geometry('geom', { type: 'point', srid: 4326 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('locations_source_external_id_idx').on(table.source, table.externalId),
    index('locations_geom_idx').using('gist', table.geom),
  ]
)
