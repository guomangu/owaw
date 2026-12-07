import type { FieldDef, EntityTypeDef, SiteDef, FieldType, RelationConfig } from '../registry/registry.types.js'

type Row = Record<string, unknown>

/** Convertit une ligne Drizzle cms_sites en SiteDef. */
export function siteRowToDef(row: Row): SiteDef {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    domain: row.domain == null ? null : String(row.domain),
    defaultLocale: String(row.defaultLocale ?? 'fr'),
    locales: Array.isArray(row.locales) ? (row.locales as string[]) : ['fr'],
    localeFallback: (row.localeFallback ?? {}) as Record<string, string>,
    themeTokens: (row.themeTokens ?? {}) as Record<string, unknown>,
    siteVariables: (row.siteVariables ?? {}) as Record<string, unknown>,
    navigation: Array.isArray(row.navigation) ? row.navigation : [],
    seoDefaults: (row.seoDefaults ?? {}) as Record<string, unknown>,
    status: String(row.status ?? 'draft') as SiteDef['status'],
  }
}

/** Convertit une ligne Drizzle cms_fields en FieldDef. */
export function fieldRowToDef(row: Row): FieldDef {
  return {
    id: String(row.id),
    entityTypeId: String(row.entityTypeId),
    name: String(row.name),
    label: String(row.label),
    fieldType: String(row.fieldType) as FieldType,
    required: Boolean(row.required),
    uniqueValue: Boolean(row.uniqueValue),
    indexed: Boolean(row.indexed),
    searchable: Boolean(row.searchable),
    localized: Boolean(row.localized),
    defaultValue: row.defaultValue ?? null,
    validationRules: (row.validationRules ?? {}) as Record<string, unknown>,
    relationConfig: (row.relationConfig ?? null) as RelationConfig | null,
    uiHints: (row.uiHints ?? {}) as Record<string, unknown>,
    position: Number(row.position ?? 0),
    private: Boolean(row.private),
    configurable: row.configurable !== false,
  }
}

/** Convertit une ligne Drizzle cms_entity_types en EntityTypeDef (fields remplis par l'appelant). */
export function entityRowToDef(row: Row, fields: FieldDef[] = []): EntityTypeDef {
  return {
    id: String(row.id),
    siteId: String(row.siteId),
    uid: String(row.uid),
    displayName: String(row.displayName),
    singularName: String(row.singularName),
    pluralName: String(row.pluralName),
    kind: String(row.kind ?? 'collection') as EntityTypeDef['kind'],
    icon: String(row.icon ?? 'layers'),
    description: row.description == null ? null : String(row.description),
    slugField: row.slugField == null ? null : String(row.slugField),
    hasGeo: Boolean(row.hasGeo),
    draftAndPublish: Boolean(row.draftAndPublish),
    i18nEnabled: Boolean(row.i18nEnabled),
    defaultCardUid: row.defaultCardUid == null ? null : String(row.defaultCardUid),
    config: (row.config ?? {}) as Record<string, unknown>,
    groupId: row.groupId == null ? null : String(row.groupId),
    pathPattern: row.pathPattern == null ? null : String(row.pathPattern),
    mainField: row.mainField == null ? null : String(row.mainField),
    listConfig: (row.listConfig ?? {}) as Record<string, unknown>,
    editConfig: (row.editConfig ?? {}) as Record<string, unknown>,
    version: Number(row.version ?? 1),
    fields,
  }
}
