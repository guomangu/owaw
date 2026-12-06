import type { FieldType } from './registry.types.js'

/** Champ d'un composant réutilisable (sans id/persistance propre : embarqué en JSON). */
export interface ComponentFieldDef {
  name: string
  label: string
  fieldType: FieldType
  required: boolean
  validationRules: Record<string, unknown>
  uiHints: Record<string, unknown>
  position: number
}

export interface ComponentDef {
  id: string
  siteId: string
  uid: string
  displayName: string
  description: string | null
  category?: string
  icon?: string
  fields: ComponentFieldDef[]
  createdAt: string
  updatedAt: string
}

export interface ComponentInput {
  uid: string
  displayName: string
  description?: string | null
  category?: string
  icon?: string
  fields: ComponentFieldDef[]
}

export type ComponentPatch = Partial<Omit<ComponentInput, 'uid'>>
