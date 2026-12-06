import { z } from 'zod'
import type { FieldType } from './registry.types.js'
import type { ComponentDef } from './component.types.js'
import { buildFieldValidator } from './field-validators.js'

/** Vue minimale d'un champ pour la validation (FieldDef ou champ de composant). */
export interface ValidatorField {
  fieldType: FieldType
  required: boolean
  validationRules?: Record<string, unknown>
}

/** Shape Zod des champs d'un composant (récursion bornée). */
export function componentShape(comp: ComponentDef, components: Map<string, ComponentDef> | undefined, depth: number): Record<string, z.ZodType> {
  const shape: Record<string, z.ZodType> = {}
  for (const cf of comp.fields) shape[cf.name] = buildFieldValidator(cf, components, depth + 1)
  return shape
}
