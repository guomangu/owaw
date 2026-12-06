import { randomUUID } from 'node:crypto'
import type { TokenRecord, TokenStore } from '../../src/cms/auth/token-store.js'
import type { SnapshotRow, SnapshotStore } from '../../src/cms/ai/snapshot-store.js'
import type { AuditEntry, AuditStore } from '../../src/cms/auth/audit-service.js'

/** Stores m\u00e9moire pour tokens, snapshots et audit (tests sans r\u00e9seau). */
export function createMemoryAiStores() {
  const tokens = new Map<string, TokenRecord>()
  const snapshots = new Map<string, SnapshotRow>()
  const auditLog: AuditEntry[] = []

  const tokenStore: TokenStore = {
    list: async () => [...tokens.values()].filter((t) => !t.revokedAt).map(({ hash, ...rest }) => { void hash; return rest }),
    create: async (input, prefix, hash) => {
      const record: TokenRecord = {
        id: randomUUID(), name: input.name, prefix, hash,
        actorKind: input.actorKind ?? 'ai', scopes: input.scopes,
        allowedSiteIds: input.allowedSiteIds ?? null, rateLimitRpm: input.rateLimitRpm ?? 120,
        expiresAt: input.expiresAt ?? null, revokedAt: null,
        kind: input.kind ?? 'api', description: input.description ?? '',
      }
      tokens.set(record.id, record)
      return record
    },
    findByPrefix: async (prefix) => [...tokens.values()].find((t) => t.prefix === prefix && !t.revokedAt) ?? null,
    revoke: async (id) => {
      const t = tokens.get(id)
      if (t) t.revokedAt = new Date()
    },
    touchLastUsed: async () => {},
    update: async (id, patch) => { const record = tokens.get(id); if (record) Object.assign(record, patch) },
    regenerate: async (id, prefix, hash) => { const record = tokens.get(id); if (record) Object.assign(record, { prefix, hash, revokedAt: null }) },
  }

  const snapshotStore: SnapshotStore = {
    create: async (input) => {
      const row: SnapshotRow = {
        id: randomUUID(), siteId: input.siteId, label: input.label, source: input.source ?? 'manual',
        actorId: input.actorId ?? null, idempotencyKey: input.idempotencyKey ?? null,
        payload: input.payload, createdAt: new Date(),
      }
      snapshots.set(row.id, row)
      return row
    },
    findById: async (id) => snapshots.get(id) ?? null,
    findByIdempotencyKey: async (key) => [...snapshots.values()].find((s) => s.idempotencyKey === key) ?? null,
    listBySite: async (siteId, limit) => [...snapshots.values()].filter((s) => s.siteId === siteId).slice(0, limit),
    updatePayload: async (id, payload) => {
      const s = snapshots.get(id)
      if (s) s.payload = payload
    },
  }

  const auditStore: AuditStore = {
    log: async (entry) => {
      auditLog.push(entry)
    },
    listRecent: async (siteId, limit) => auditLog.filter((a) => a.siteId === siteId).slice(0, limit),
    query: async (siteId, filters) => {
      const selected = auditLog.filter((a) => a.siteId === siteId && (!filters.action || a.action === filters.action) && (!filters.actorId || a.actorId === filters.actorId) && (!filters.resourceType || a.resourceType === filters.resourceType))
      return { total: selected.length, items: selected.slice(filters.offset ?? 0, (filters.offset ?? 0) + (filters.limit ?? 100)) }
    },
  }

  return { tokens: tokenStore, snapshots: snapshotStore, audit: auditStore, auditLog }
}
