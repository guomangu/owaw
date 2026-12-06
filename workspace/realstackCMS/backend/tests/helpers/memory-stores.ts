import { randomUUID } from 'node:crypto'
import { ApiError } from '../../src/lib/errors.js'
import { entityRowToDef, siteRowToDef } from '../../src/cms/admin/mappers.js'
import { createMemoryFieldStore } from './memory-field-store.js'
import type { EntityStore, FieldInput, FieldPatch, FieldStore, EntityTypeInput, EntityTypePatch } from '../../src/cms/admin/entity-store.types.js'
import type { SiteInput, SitePatch, SiteStore } from '../../src/cms/admin/site-store.js'

type Row = Record<string, unknown>

/** Magasins en m\u00e9moire (SiteStore + EntityStore + FieldStore) pour tests sans r\u00e9seau. */
export function createMemoryStores() {
  const siteRows = new Map<string, Row>()
  const entityRows = new Map<string, Row>()
  const now = () => new Date()

  const sites: SiteStore = {
    listActive: async () => [...siteRows.values()].filter((r) => !r.deletedAt).map(siteRowToDef),
    findBySlug: async (slug) => {
      const row = [...siteRows.values()].find((r) => r.slug === slug && !r.deletedAt)
      return row ? siteRowToDef(row) : null
    },
    findById: async (id) => {
      const row = siteRows.get(id)
      return row && !row.deletedAt ? siteRowToDef(row) : null
    },
    create: async (input: SiteInput) => {
      if (await sites.findBySlug(input.slug)) throw new ApiError(409, 'SITE_CONFLICT', 'Slug d\u00e9j\u00e0 utilis\u00e9.')
      const row: Row = {
        id: randomUUID(), slug: input.slug, name: input.name, domain: input.domain ?? null,
        defaultLocale: input.defaultLocale ?? 'fr', locales: input.locales ?? ['fr'],
        localeFallback: input.localeFallback ?? {},
        themeTokens: input.themeTokens ?? {}, navigation: input.navigation ?? [],
        seoDefaults: input.seoDefaults ?? {}, status: input.status ?? 'draft',
        createdAt: now(), updatedAt: now(), deletedAt: null,
      }
      siteRows.set(row.id as string, row)
      return siteRowToDef(row)
    },
    update: async (id, patch: SitePatch) => {
      const row = siteRows.get(id)
      if (!row || row.deletedAt) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      Object.assign(row, patch, { updatedAt: now() })
      return siteRowToDef(row)
    },
    softDelete: async (id) => {
      const row = siteRows.get(id)
      if (!row || row.deletedAt) throw new ApiError(404, 'SITE_NOT_FOUND', 'Site introuvable.')
      row.deletedAt = now()
    },
  }

  const { fields, fieldsOf } = createMemoryFieldStore(now)

  const entities: EntityStore = {
    listBySite: async (siteId) =>
      [...entityRows.values()].filter((r) => r.siteId === siteId && !r.deletedAt).map((r) => entityRowToDef(r, fieldsOf(r.id as string))),
    findByUid: async (siteId, uid) => {
      const row = [...entityRows.values()].find((r) => r.siteId === siteId && r.uid === uid && !r.deletedAt)
      return row ? entityRowToDef(row, fieldsOf(row.id as string)) : null
    },
    findById: async (id) => {
      const row = entityRows.get(id)
      return row && !row.deletedAt ? entityRowToDef(row, fieldsOf(id)) : null
    },
    create: async (siteId, input: EntityTypeInput, initialFields: FieldInput[]) => {
      if (await entities.findByUid(siteId, input.uid)) throw new ApiError(409, 'ENTITY_CONFLICT', 'UID d\u00e9j\u00e0 utilis\u00e9.')
      const row: Row = {
        id: randomUUID(), siteId, uid: input.uid, displayName: input.displayName,
        singularName: input.singularName, pluralName: input.pluralName, kind: input.kind ?? 'collection',
        icon: input.icon ?? 'layers', description: input.description ?? null, slugField: input.slugField ?? null, pathPattern: input.pathPattern ?? null,
        hasGeo: input.hasGeo ?? false, draftAndPublish: input.draftAndPublish ?? true,
        i18nEnabled: input.i18nEnabled ?? false, defaultCardUid: null, config: input.config ?? {}, groupId: input.groupId ?? null, mainField: input.mainField ?? null, listConfig: input.listConfig ?? {}, editConfig: input.editConfig ?? {},
        version: 1, createdAt: now(), updatedAt: now(), deletedAt: null,
      }
      entityRows.set(row.id as string, row)
      for (const [i, f] of initialFields.entries()) await fields.add(row.id as string, { ...f, position: f.position ?? i })
      return entityRowToDef(row, fieldsOf(row.id as string))
    },
    update: async (id, patch: EntityTypePatch) => {
      const row = entityRows.get(id)
      if (!row || row.deletedAt) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
      Object.assign(row, patch, { version: Number(row.version) + 1, updatedAt: now() })
      return entityRowToDef(row, fieldsOf(id))
    },
    softDelete: async (id) => {
      const row = entityRows.get(id)
      if (!row || row.deletedAt) throw new ApiError(404, 'ENTITY_TYPE_NOT_FOUND', 'Entit\u00e9 introuvable.')
      row.deletedAt = now()
    },
  }

  return { sites, entities, fields }
}
