import { and, eq, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsEntityTypes, cmsFields } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import { entityRowToDef, fieldRowToDef, fieldToStorage } from './mappers.js'
import type { EntityStore } from './entity-store.types.js'
import type { FieldDef } from '../registry/registry.types.js'

function notFound(code: string, msg: string): never {
  throw new ApiError(404, code, msg)
}

/** Impl\u00e9mentation Drizzle du EntityStore (les champs vivent dans field-store.drizzle.ts). */
export function createDrizzleEntityStore(): EntityStore {
  const db = () => getDb()
  const activeEntity = (id: string) => and(eq(cmsEntityTypes.id, id), isNull(cmsEntityTypes.deletedAt))

  const fieldsOf = async (entityTypeId: string): Promise<FieldDef[]> => {
    const rows = await db()
      .select()
      .from(cmsFields)
      .where(eq(cmsFields.entityTypeId, entityTypeId))
      .orderBy(cmsFields.position)
    return rows.map((r) => fieldRowToDef(r))
  }

  const entities: EntityStore = {
    listBySite: async (siteId) => {
      const rows = await db()
        .select()
        .from(cmsEntityTypes)
        .where(and(eq(cmsEntityTypes.siteId, siteId), isNull(cmsEntityTypes.deletedAt)))
      return Promise.all(rows.map(async (r) => entityRowToDef(r, await fieldsOf(r.id))))
    },
    findByUid: async (siteId, uid) => {
      const [row] = await db()
        .select()
        .from(cmsEntityTypes)
        .where(and(eq(cmsEntityTypes.siteId, siteId), eq(cmsEntityTypes.uid, uid), isNull(cmsEntityTypes.deletedAt)))
        .limit(1)
      return row ? entityRowToDef(row, await fieldsOf(row.id)) : null
    },
    findById: async (id) => {
      const [row] = await db().select().from(cmsEntityTypes).where(activeEntity(id)).limit(1)
      return row ? entityRowToDef(row, await fieldsOf(row.id)) : null
    },
    create: async (siteId, input, fields) => {
      const [row] = await db()
        .insert(cmsEntityTypes)
        .values({
          siteId,
          uid: input.uid,
          displayName: input.displayName,
          singularName: input.singularName,
          pluralName: input.pluralName,
          kind: input.kind ?? 'collection',
          icon: input.icon ?? 'layers',
          description: input.description ?? null,
          slugField: input.slugField ?? null,
          hasGeo: input.hasGeo ?? false,
          draftAndPublish: input.draftAndPublish ?? true,
          i18nEnabled: input.i18nEnabled ?? false,
          config: input.config ?? {},
          groupId: input.groupId ?? null,
          pathPattern: input.pathPattern ?? null,
          mainField: input.mainField ?? null,
          listConfig: input.listConfig ?? {},
          editConfig: input.editConfig ?? {},
        })
        .returning()
      for (const [index, field] of fields.entries()) {
        await db().insert(cmsFields).values({ ...fieldToStorage(field as any), entityTypeId: row.id, position: field.position ?? index } as any)
      }
      return entityRowToDef(row, await fieldsOf(row.id))
    },
    update: async (id, patch) => {
      const [row] = await db()
        .update(cmsEntityTypes)
        .set({ ...patch, version: undefined, updatedAt: new Date() })
        .where(activeEntity(id))
        .returning()
      if (!row) notFound('ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
      const current = await entities.findById(id)
      await db().update(cmsEntityTypes).set({ version: (current?.version ?? 1) + 1 }).where(eq(cmsEntityTypes.id, id))
      return entityRowToDef(row, await fieldsOf(row.id))
    },
    softDelete: async (id) => {
      const [row] = await db().update(cmsEntityTypes).set({ deletedAt: new Date() }).where(activeEntity(id)).returning()
      if (!row) notFound('ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
    },
  }
  return entities
}
