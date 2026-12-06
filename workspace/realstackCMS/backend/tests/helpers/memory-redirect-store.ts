import { randomUUID } from 'node:crypto'
import { ApiError } from '../../src/lib/errors.js'
import type { RedirectDef, RedirectInput, RedirectStore } from '../../src/cms/seo/redirect-store.js'

type MemRow = RedirectDef

/** RedirectStore mémoire pour tests (avec compteur de hits). */
export function createMemoryRedirectStore(): RedirectStore & { rows: Map<string, MemRow> } {
  const rows = new Map<string, MemRow>()
  return {
    rows,
    create: async (siteId, input: RedirectInput) => {
      const dup = [...rows.values()].find((r) => r.siteId === siteId && r.sourcePath === input.sourcePath && r.isRegex === (input.isRegex ?? false))
      if (dup) throw new ApiError(409, 'REDIRECT_CONFLICT', `Source déjà utilisée : ${input.sourcePath}.`)
      const row: MemRow = {
        id: randomUUID(),
        siteId,
        sourcePath: input.sourcePath,
        targetPath: input.targetPath,
        statusCode: input.statusCode,
        isRegex: input.isRegex ?? false,
        hitCount: 0,
        createdAt: new Date().toISOString(),
      }
      rows.set(row.id, row)
      return { ...row }
    },
    update: async (id, input) => {
      const row = rows.get(id)
      if (!row) throw new ApiError(404, 'REDIRECT_NOT_FOUND', 'Redirection introuvable.')
      const updated: MemRow = { ...row, ...input }
      rows.set(id, updated)
      return { ...updated }
    },
    listBySite: async (siteId) => [...rows.values()].filter((r) => r.siteId === siteId).map((r) => ({ ...r })),
    findBySource: async (siteId, sourcePath) => {
      const row = [...rows.values()].find((r) => r.siteId === siteId && r.sourcePath === sourcePath)
      return row ? { ...row } : null
    },
    delete: async (id) => {
      if (!rows.delete(id)) throw new ApiError(404, 'REDIRECT_NOT_FOUND', 'Redirection introuvable.')
    },
    incrementHits: async (id) => {
      const row = rows.get(id)
      if (row) row.hitCount += 1
    },
  }
}
