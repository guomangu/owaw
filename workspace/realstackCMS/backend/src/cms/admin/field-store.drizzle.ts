import { and, eq } from 'drizzle-orm'
import { getDb } from '../../db/client.js'
import { cmsFields } from '../../db/schema.js'
import { ApiError } from '../../lib/errors.js'
import { fieldRowToDef } from './mappers.js'
import { fieldToStorage } from './mappers.js'
import type { FieldDef } from '../registry/registry.types.js'
import type { FieldInput, FieldPatch, FieldStore } from './entity-store.types.js'

function notFound(code: string, msg: string): never {
  throw new ApiError(404, code, msg)
}

export function createDrizzleFieldStore(): FieldStore {
  const db = () => getDb()
  const fieldsOf = async (entityTypeId: string): Promise<FieldDef[]> => {
    const rows = await db().select().from(cmsFields).where(eq(cmsFields.entityTypeId, entityTypeId)).orderBy(cmsFields.position)
    return rows.map((r) => fieldRowToDef(r))
  }
  void fieldsOf
  const fields: FieldStore = {
    listByEntity: fieldsOf,
    findByName: async (entityTypeId, name) => {
      const [row] = await db()
        .select()
        .from(cmsFields)
        .where(and(eq(cmsFields.entityTypeId, entityTypeId), eq(cmsFields.name, name)))
        .limit(1)
      return row ? fieldRowToDef(row) : null
    },
    add: async (entityTypeId, input) => {
      const [row] = await db().insert(cmsFields).values({ ...fieldToStorage(input as any), entityTypeId } as any).returning()
      return fieldRowToDef(row)
    },
    update: async (entityTypeId, name, patch) => {
      const [row] = await db()
        .update(cmsFields)
        .set({ ...fieldToStorage(patch as any), updatedAt: new Date() } as any)
        .where(and(eq(cmsFields.entityTypeId, entityTypeId), eq(cmsFields.name, name)))
        .returning()
      if (!row) notFound('FIELD_NOT_FOUND', `Champ "${name}" introuvable.`)
      return fieldRowToDef(row)
    },
    remove: async (entityTypeId, name) => {
      const [row] = await db()
        .delete(cmsFields)
        .where(and(eq(cmsFields.entityTypeId, entityTypeId), eq(cmsFields.name, name)))
        .returning()
      if (!row) notFound('FIELD_NOT_FOUND', `Champ "${name}" introuvable.`)
    },
  }
  return fields
}
