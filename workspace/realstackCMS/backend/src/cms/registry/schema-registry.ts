import { ApiError } from '../../lib/errors.js'
import { SYSTEM_FIELDS, type EntityTypeDef, type FieldDef, type SiteSchema } from './registry.types.js'

export interface SchemaRegistryDeps {
  load: (siteId: string) => Promise<SiteSchema>
  onInvalidate?: (siteId: string) => Promise<void>
}

export interface SchemaRegistry {
  getSchema: (siteId: string) => Promise<SiteSchema>
  invalidate: (siteId: string) => Promise<void>
  entity: (siteId: string, entityUid: string) => Promise<EntityTypeDef>
  field: (siteId: string, entityUid: string, fieldName: string) => Promise<FieldDef>
  queryableFields: (siteId: string, entityUid: string) => Promise<Set<string>>
}

/**
 * Cache m\u00e9moire des sch\u00e9mas de sites avec invalidation explicite
 * (appel\u00e9e apr\u00e8s toute mutation de structure, + publication Redis optionnelle).
 */
export function createSchemaRegistry(deps: SchemaRegistryDeps): SchemaRegistry {
  const cache = new Map<string, SiteSchema>()

  async function getSchema(siteId: string): Promise<SiteSchema> {
    const hit = cache.get(siteId)
    if (hit) return hit
    const schema = await deps.load(siteId)
    cache.set(siteId, schema)
    return schema
  }

  async function invalidate(siteId: string): Promise<void> {
    cache.delete(siteId)
    await deps.onInvalidate?.(siteId)
  }

  async function entity(siteId: string, entityUid: string): Promise<EntityTypeDef> {
    const schema = await getSchema(siteId)
    const found = schema.entityTypes.find((e) => e.uid === entityUid)
    if (!found) {
      throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', `Entit\u00e9 "${entityUid}" introuvable sur ce site.`)
    }
    return found
  }

  async function field(siteId: string, entityUid: string, fieldName: string): Promise<FieldDef> {
    const et = await entity(siteId, entityUid)
    const found = et.fields.find((f) => f.name === fieldName)
    if (!found) {
      throw new ApiError(400, 'INVALID_QUERY_FIELD', `Champ "${fieldName}" inconnu sur "${entityUid}".`)
    }
    return found
  }

  async function queryableFields(siteId: string, entityUid: string): Promise<Set<string>> {
    const et = await entity(siteId, entityUid)
    return new Set([...SYSTEM_FIELDS, ...et.fields.map((f) => f.name)])
  }

  return { getSchema, invalidate, entity, field, queryableFields }
}
