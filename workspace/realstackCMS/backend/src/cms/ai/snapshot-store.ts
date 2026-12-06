import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsConfigSnapshots } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'

export interface SnapshotRow {
  id: string
  siteId: string
  label: string
  source: 'ai_blueprint' | 'manual' | 'pre_rollback'
  actorId: string | null
  idempotencyKey: string | null
  payload: Record<string, unknown>
  createdAt: Date
}

export interface SnapshotStore {
  create: (input: { siteId: string; label: string; source?: SnapshotRow['source']; actorId?: string | null; idempotencyKey?: string | null; payload: Record<string, unknown> }) => Promise<SnapshotRow>
  findById: (id: string) => Promise<SnapshotRow | null>
  findByIdempotencyKey: (key: string) => Promise<SnapshotRow | null>
  listBySite: (siteId: string, limit: number) => Promise<SnapshotRow[]>
  updatePayload: (id: string, payload: Record<string, unknown>) => Promise<void>
}

const rowToSnapshot = (r: Record<string, unknown>): SnapshotRow => ({
  id: String(r.id),
  siteId: String(r.siteId),
  label: String(r.label),
  source: String(r.source ?? 'manual') as SnapshotRow['source'],
  actorId: r.actorId == null ? null : String(r.actorId),
  idempotencyKey: r.idempotencyKey == null ? null : String(r.idempotencyKey),
  payload: (r.payload ?? {}) as Record<string, unknown>,
  createdAt: r.createdAt as Date,
})

/** SnapshotStore Drizzle. */
export function createDrizzleSnapshotStore(): SnapshotStore {
  const db = () => getDb()
  return {
    create: async (input) => {
      const [row] = await db()
        .insert(cmsConfigSnapshots)
        .values({
          siteId: input.siteId,
          label: input.label,
          source: input.source ?? 'manual',
          actorId: input.actorId ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          payload: input.payload,
        })
        .returning()
      return rowToSnapshot(row)
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsConfigSnapshots).where(eq(cmsConfigSnapshots.id, id)).limit(1)
      return row ? rowToSnapshot(row) : null
    },
    findByIdempotencyKey: async (key) => {
      const [row] = await db()
        .select()
        .from(cmsConfigSnapshots)
        .where(and(eq(cmsConfigSnapshots.idempotencyKey, key), sql`idempotency_key IS NOT NULL`))
        .limit(1)
      return row ? rowToSnapshot(row) : null
    },
    listBySite: async (siteId, limit) => {
      const rows = await db()
        .select()
        .from(cmsConfigSnapshots)
        .where(eq(cmsConfigSnapshots.siteId, siteId))
        .orderBy(sql`${cmsConfigSnapshots.createdAt} DESC`)
        .limit(limit)
      return rows.map((r) => rowToSnapshot(r))
    },
    updatePayload: async (id, payload) => {
      await db().update(cmsConfigSnapshots).set({ payload }).where(eq(cmsConfigSnapshots.id, id))
    },
  }
}

export function snapshotNotFound(id: string): never {
  throw new ApiError(404, 'SNAPSHOT_NOT_FOUND', `Snapshot introuvable : ${id}.`)
}
