export interface DocumentLock {
  id: string
  docRowId: string
  userId: string
  displayName: string
  expiresAt: string
  createdAt: string
}

export interface AcquireLockInput {
  docRowId: string
  siteId: string
  userId: string
  displayName: string
  ttlSec: number
  now?: Date
}

export const LOCK_TTL_SEC = 30
export const LOCK_TTL_MIN = 5
export const LOCK_TTL_MAX = 120

/** TTL de verrou borné (défaut 30s, bornes 5s..120s). */
export function clampLockTtl(ttl: unknown): number {
  const n = Number(ttl)
  if (!Number.isFinite(n)) return LOCK_TTL_SEC
  return Math.min(LOCK_TTL_MAX, Math.max(LOCK_TTL_MIN, Math.round(n)))
}

/** Port des verrous souples par document (un verrou actif max, heartbeat TTL 30s). */
export interface LockStore {
  acquire: (input: AcquireLockInput) => Promise<DocumentLock>
  heartbeat: (docRowId: string, userId: string, ttlSec: number, now?: Date) => Promise<DocumentLock | null>
  release: (docRowId: string, userId: string) => Promise<boolean>
  getActive: (docRowId: string, now?: Date) => Promise<DocumentLock | null>
  listActiveBySite: (siteId: string, now?: Date) => Promise<DocumentLock[]>
  releaseForDoc: (docRowId: string) => Promise<void>
  purgeExpired: (now?: Date) => Promise<number>
}
