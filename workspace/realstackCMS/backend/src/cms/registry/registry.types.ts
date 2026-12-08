/** Types partag\u00e9s du registre de sch\u00e9ma CMS (sites, entit\u00e9s, champs). */

export const FIELD_TYPES = [
  'string', 'text', 'richtext', 'number', 'integer', 'boolean',
  'date', 'datetime', 'email', 'url', 'slug', 'enum',
  'media', 'geo_point', 'relation', 'json', 'computed', 'component', 'blocks',
  'decimal', 'biginteger', 'time', 'password', 'color',
  'taxonomy',
  'matrix',
] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export const CARDINALITIES = ['oneToOne', 'oneToMany', 'manyToOne', 'manyToMany'] as const
export type Cardinality = (typeof CARDINALITIES)[number]

export interface RelationConfig {
  targetEntityUid: string
  cardinality: Cardinality
  inverseField?: string
  onDelete?: 'unlink' | 'restrict'
}

export interface FieldDef {
  id: string
  entityTypeId: string
  name: string
  label: string
  fieldType: FieldType
  required: boolean
  uniqueValue: boolean
  indexed: boolean
  searchable: boolean
  localized: boolean
  defaultValue: unknown
  validationRules: Record<string, unknown>
  relationConfig: RelationConfig | null
  uiHints: Record<string, unknown>
  position: number
  private?: boolean
  configurable?: boolean
  tabName?: string | null
  widthPct?: 25 | 50 | 75 | 100
  conditionJson?: unknown
  helpText?: string | null
  reusableFieldId?: string | null
}

export interface EntityTypeDef {
  id: string
  siteId: string
  uid: string
  displayName: string
  singularName: string
  pluralName: string
  kind: 'collection' | 'single'
  icon: string
  description: string | null
  slugField: string | null
  hasGeo: boolean
  draftAndPublish: boolean
  i18nEnabled: boolean
  defaultCardUid: string | null
  config: Record<string, unknown>
  version: number
  fields: FieldDef[]
  groupId?: string | null
  mainField?: string | null
  listConfig?: Record<string, unknown>
  editConfig?: Record<string, unknown>
  pathPattern?: string | null
}

export interface SiteDef {
  id: string
  slug: string
  name: string
  domain: string | null
  defaultLocale: string
  locales: string[]
  localeFallback: Record<string, string>
  themeTokens: Record<string, unknown>
  siteVariables?: Record<string, unknown>
  navigation: unknown[]
  seoDefaults: Record<string, unknown>
  preferences?: Record<string, unknown>
  status: 'draft' | 'published' | 'archived'
}
export interface SiteSchema {
  site: SiteDef
  entityTypes: EntityTypeDef[]
}

/** Champs syst\u00e8me autoris\u00e9s dans filtres/tris/projections en plus des champs m\u00e9tier. */
export const SYSTEM_FIELDS = [
  'id', 'documentId', 'entityUid', 'slug', 'locale', 'status',
  'createdAt', 'updatedAt', 'publishedAt', 'version',
] as const

export const UID_REGEX = /^[a-z][a-z0-9-]{0,62}$/
export const SLUG_REGEX = /^[a-z0-9-]+$/
