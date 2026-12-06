import { randomUUID } from 'node:crypto'
import { ApiError } from '../../src/lib/errors.js'
import type { ComponentDef, ComponentInput, ComponentPatch } from '../../src/cms/registry/component.types.js'
import type { ComponentStore } from '../../src/cms/registry/component-store.js'

/** ComponentStore mémoire pour tests. */
export function createMemoryComponentStore(): ComponentStore & { rows: Map<string, ComponentDef> } {
  const rows = new Map<string, ComponentDef>()
  const key = (siteId: string, uid: string) => `${siteId}:${uid}`
  const toDef = (r: ComponentDef): ComponentDef => ({ ...r, fields: r.fields.map((f) => ({ ...f })) })
  return {
    rows,
    listBySite: async (siteId) => [...rows.values()].filter((r) => r.siteId === siteId).map(toDef),
    findByUid: async (siteId, uid) => {
      const row = rows.get(key(siteId, uid))
      return row ? toDef(row) : null
    },
    create: async (siteId, input: ComponentInput) => {
      if (rows.has(key(siteId, input.uid))) throw new ApiError(409, 'COMPONENT_CONFLICT', `Composant "${input.uid}" déjà existant.`)
      const now = new Date().toISOString()
      const row: ComponentDef = { id: randomUUID(), siteId, uid: input.uid, displayName: input.displayName, description: input.description ?? null, category: input.category ?? 'default', icon: input.icon ?? 'layers', fields: input.fields, createdAt: now, updatedAt: now }
      rows.set(key(siteId, input.uid), row)
      return toDef(row)
    },
    update: async (siteId, uid, patch: ComponentPatch) => {
      const row = rows.get(key(siteId, uid))
      if (!row) throw new ApiError(404, 'COMPONENT_NOT_FOUND', `Composant "${uid}" introuvable.`)
      Object.assign(row, patch, { updatedAt: new Date().toISOString() })
      return toDef(row)
    },
    delete: async (siteId, uid) => {
      if (!rows.delete(key(siteId, uid))) throw new ApiError(404, 'COMPONENT_NOT_FOUND', `Composant "${uid}" introuvable.`)
    },
  }
}
