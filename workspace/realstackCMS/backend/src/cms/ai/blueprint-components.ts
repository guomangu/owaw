import type { ComponentStore } from '../registry/component-store.js'
import type { BlueprintComponentSchema } from './blueprint.schema.js'
import type { z } from 'zod'

type BlueprintComponent = z.infer<typeof BlueprintComponentSchema>

/** Exporte les composants d'un site au format Blueprint. */
export async function exportBlueprintComponents(deps: { components?: ComponentStore }, siteId: string): Promise<BlueprintComponent[]> {
  if (!deps.components) return []
  const list = await deps.components.listBySite(siteId)
  return list.map((c) => ({ uid: c.uid, displayName: c.displayName, description: c.description, fields: c.fields as never }))
}

/** Applique (upsert) les composants d'un blueprint sur un site. */
export async function applyBlueprintComponents(deps: { components?: ComponentStore }, siteId: string, components: BlueprintComponent[]): Promise<{ created: number; updated: number }> {
  if (!deps.components) return { created: 0, updated: 0 }
  let created = 0
  let updated = 0
  for (const c of components) {
    const existing = await deps.components.findByUid(siteId, c.uid)
    if (existing) {
      await deps.components.update(siteId, c.uid, { displayName: c.displayName, description: c.description ?? null, fields: c.fields as never })
      updated += 1
    } else {
      await deps.components.create(siteId, { uid: c.uid, displayName: c.displayName, description: c.description ?? null, fields: c.fields as never })
      created += 1
    }
  }
  return { created, updated }
}
