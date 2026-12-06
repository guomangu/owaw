import { ApiError } from '../../lib/errors.js'
import type { SchemaRegistry } from '../registry/schema-registry.js'
import type { Cardinality, FieldDef } from '../registry/registry.types.js'
import type { EntityStore, EntityTypeInput, FieldInput, FieldPatch, FieldStore } from './entity-store.types.js'
import type { EntityTypeDef } from '../registry/registry.types.js'

export interface SchemaServiceDeps {
  entities: EntityStore
  fields: FieldStore
  registry: SchemaRegistry
}

/** Cardinalit\u00e9 inverse automatique pour le champ miroir d'une relation. */
export function mirrorCardinality(c: Cardinality): Cardinality {
  switch (c) {
    case 'oneToOne':
      return 'oneToOne'
    case 'oneToMany':
      return 'manyToOne'
    case 'manyToOne':
      return 'oneToMany'
    case 'manyToMany':
      return 'manyToMany'
  }
}

/**
 * Fa\u00e7ade m\u00e9tier du sch\u00e9ma : cr\u00e9ation des champs avec g\u00e9n\u00e9ration du champ
 * inverse sur l'entit\u00e9 cible, et invalidation du SchemaRegistry apr\u00e8s chaque mutation.
 */
export function createSchemaService(deps: SchemaServiceDeps) {
  const { entities, fields, registry } = deps

  async function addField(
    siteId: string,
    entityUid: string,
    input: FieldInput
  ): Promise<{ field: FieldDef; inverseField?: FieldDef }> {
    const source = await entities.findByUid(siteId, entityUid)
    if (!source) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', `Entit\u00e9 "${entityUid}" introuvable.`)
    const rel = input.relationConfig ?? null
    if (input.fieldType === 'relation') {
      if (!rel) throw new ApiError(400, 'RELATION_CONFIG_REQUIRED', 'relationConfig requis pour un champ relation.')
      const target = await entities.findByUid(siteId, rel.targetEntityUid)
      if (!target) {
        throw new ApiError(400, 'RELATION_TARGET_NOT_FOUND', `Entit\u00e9 cible "${rel.targetEntityUid}" introuvable.`)
      }
    }
    const field = await fields.add(source.id, input)
    let inverseField: FieldDef | undefined
    if (input.fieldType === 'relation' && rel?.inverseField) {
      const target = (await entities.findByUid(siteId, rel.targetEntityUid))!
      inverseField = await fields.add(target.id, {
        name: rel.inverseField,
        label: `${source.displayName} (inverse)`,
        fieldType: 'relation',
        relationConfig: {
          targetEntityUid: entityUid,
          cardinality: mirrorCardinality(rel.cardinality),
          onDelete: rel.onDelete ?? 'unlink',
        },
        position: target.fields.length,
      })
    }
    await registry.invalidate(siteId)
    return { field, inverseField }
  }

  async function createEntity(siteId: string, input: EntityTypeInput, initialFields: FieldInput[]): Promise<EntityTypeDef> {
    const created = await entities.create(siteId, input, initialFields)
    await registry.invalidate(siteId)
    return created
  }

  async function updateField(siteId: string, entityUid: string, name: string, patch: FieldPatch): Promise<FieldDef> {
    const et = await entities.findByUid(siteId, entityUid)
    if (!et) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', `Entit\u00e9 "${entityUid}" introuvable.`)
    const updated = await fields.update(et.id, name, patch)
    await registry.invalidate(siteId)
    return updated
  }

  async function deleteField(siteId: string, entityUid: string, name: string): Promise<void> {
    const et = await entities.findByUid(siteId, entityUid)
    if (!et) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', `Entit\u00e9 "${entityUid}" introuvable.`)
    await fields.remove(et.id, name)
    await registry.invalidate(siteId)
  }

  async function listEntityTypes(siteId: string): Promise<EntityTypeDef[]> {
    return entities.listBySite(siteId)
  }

  return { addField, createEntity, updateField, deleteField, listEntityTypes, entities }
}

export type SchemaService = ReturnType<typeof createSchemaService>
