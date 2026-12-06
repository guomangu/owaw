import { z } from 'zod'
import { buildFieldValidator } from './field-validators.js'
import type { ComponentDef } from './component.types.js'
import type { EntityTypeDef } from './registry.types.js'

/** Champs exclus de la validation `data` (relations synchronis\u00e9es \u00e0 part, computed en lecture). */
const isDataField = (fieldType: string): boolean => fieldType !== 'relation' && fieldType !== 'computed'

/** Compile dynamiquement les champs d'une entit\u00e9 en ZodObject (Zod v4). */
export function compileEntityDataSchema(entity: EntityTypeDef, components?: Map<string, ComponentDef>): z.ZodObject<Record<string, z.ZodType>> {
  const shape: Record<string, z.ZodType> = {}
  for (const field of entity.fields.filter((f) => isDataField(f.fieldType))) {
    shape[field.name] = buildFieldValidator(field, components)
  }
  return z.object(shape)
}

export interface DataValidationResult {
  success: boolean
  errors: { path: string; message: string }[]
}

/** Valide le payload `data` d'un document contre le sch\u00e9ma dynamique de son entit\u00e9. */
export function validateDocumentData(entity: EntityTypeDef, data: unknown, components?: Map<string, ComponentDef>): DataValidationResult {
  const schema = compileEntityDataSchema(entity, components)
  const parsed = schema.safeParse(data ?? {})
  if (parsed.success) return { success: true, errors: [] }
  return {
    success: false,
    errors: parsed.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  }
}
