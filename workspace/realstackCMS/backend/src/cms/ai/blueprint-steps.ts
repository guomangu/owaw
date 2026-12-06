import { randomUUID } from 'node:crypto'
import type { EntityStore, FieldStore } from '../admin/entity-store.types.js'
import type { SiteStore } from '../admin/site-store.js'
import type { CardStore } from '../cards/card-repo.js'
import type { ViewStore } from '../views/view-repo.js'
import type { PageStore } from '../pages/page-repo.js'
import type { DocumentStore } from '../documents/document-store.types.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { Blueprint } from './blueprint.schema.js'

export interface StepDeps {
  sites: SiteStore
  entities: EntityStore
  fields: FieldStore
  cards: CardStore
  views: ViewStore
  pages: PageStore
  docStore: DocumentStore
  registry: SchemaRegistry
}

export interface StepSummary {
  created: number
  updated: number
}

/** Étapes A-D : site, entity types, champs scalaires puis relations (+ inverses). */
export async function applySchemaSteps(deps: StepDeps, bp: Blueprint, siteId: string, summary: StepSummary): Promise<void> {
  for (const et of bp.entityTypes) {
    const existing = await deps.entities.findByUid(siteId, et.uid)
    if (existing) {
      summary.updated += 1
      const { uid: _uid, fields: _fields, ...patch } = et
      await deps.entities.update(existing.id, patch as never)
    } else {
      summary.created += 1
      const { fields: initialFields, ...entityInput } = et
      await deps.entities.create(siteId, entityInput as never, initialFields as never)
    }
    const current = (await deps.entities.findByUid(siteId, et.uid))!
    const scalar = et.fields.filter((f) => f.fieldType !== 'relation')
    const relations = et.fields.filter((f) => f.fieldType === 'relation')
    for (const field of scalar) {
      const found = await deps.fields.findByName(current.id, field.name)
      if (found) await deps.fields.update(current.id, field.name, field)
      else await deps.fields.add(current.id, field)
    }
    for (const field of relations) {
      const found = await deps.fields.findByName(current.id, field.name)
      if (found) await deps.fields.update(current.id, field.name, field)
      else {
        await deps.fields.add(current.id, field)
        const inverse = field.relationConfig?.inverseField
        if (inverse && field.relationConfig) {
          const target = await deps.entities.findByUid(siteId, field.relationConfig.targetEntityUid)
          if (target && !(await deps.fields.findByName(target.id, inverse))) {
            const mirror = { oneToOne: 'oneToOne', oneToMany: 'manyToOne', manyToOne: 'oneToMany', manyToMany: 'manyToMany' } as const
            await deps.fields.add(target.id, {
              name: inverse,
              label: `${et.displayName} (inverse)`,
              fieldType: 'relation',
              relationConfig: { targetEntityUid: et.uid, cardinality: mirror[field.relationConfig.cardinality], onDelete: field.relationConfig.onDelete ?? 'unlink' },
            })
          }
        }
      }
    }
  }
}
