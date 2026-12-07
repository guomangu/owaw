import type { EntityTypeDef, FieldDef, FieldType, RelationConfig, SiteSchema } from '../registry/registry.types.js'

export interface EntityTypeInput {
  uid: string
  displayName: string
  singularName: string
  pluralName: string
  kind?: 'collection' | 'single'
  icon?: string
  description?: string | null
  slugField?: string | null
  hasGeo?: boolean
  draftAndPublish?: boolean
  i18nEnabled?: boolean
  config?: Record<string, unknown>
  groupId?: string | null
  mainField?: string | null
  listConfig?: Record<string, unknown>
  editConfig?: Record<string, unknown>
  pathPattern?: string | null
}

export type EntityTypePatch = Partial<EntityTypeInput>

export interface FieldInput {
  name: string
  label: string
  fieldType: FieldType
  required?: boolean
  uniqueValue?: boolean
  indexed?: boolean
  searchable?: boolean
  localized?: boolean
  defaultValue?: unknown
  validationRules?: Record<string, unknown>
  relationConfig?: RelationConfig | null
  uiHints?: Record<string, unknown>
  position?: number
  private?: boolean
  configurable?: boolean
  tabName?: string | null; widthPct?: 25 | 50 | 75 | 100; conditionJson?: unknown; helpText?: string | null; reusableFieldId?: string | null
}

export type FieldPatch = Partial<Omit<FieldInput, 'name' | 'fieldType'>>

/** Port d'acc\u00e8s aux types d'entit\u00e9s. */
export interface EntityStore {
  listBySite: (siteId: string) => Promise<EntityTypeDef[]>
  findByUid: (siteId: string, uid: string) => Promise<EntityTypeDef | null>
  findById: (id: string) => Promise<EntityTypeDef | null>
  create: (siteId: string, input: EntityTypeInput, fields: FieldInput[]) => Promise<EntityTypeDef>
  update: (id: string, patch: EntityTypePatch) => Promise<EntityTypeDef>
  softDelete: (id: string) => Promise<void>
}

/** Port d'acc\u00e8s aux champs d'entit\u00e9. */
export interface FieldStore {
  listByEntity: (entityTypeId: string) => Promise<FieldDef[]>
  findByName: (entityTypeId: string, name: string) => Promise<FieldDef | null>
  add: (entityTypeId: string, input: FieldInput) => Promise<FieldDef>
  update: (entityTypeId: string, name: string, patch: FieldPatch) => Promise<FieldDef>
  remove: (entityTypeId: string, name: string) => Promise<void>
}

/** Charge le sch\u00e9ma complet d'un site (site + entit\u00e9s + champs). */
export type SchemaLoader = (siteId: string) => Promise<SiteSchema>
