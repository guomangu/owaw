import { z } from 'zod'
import { CARDINALITIES, FIELD_TYPES, UID_REGEX } from '../registry/registry.types.js'

const Slug = z.string().trim().regex(UID_REGEX)

export const BlueprintFieldSchema = z.object({
  name: Slug,
  label: z.string().trim().min(1).max(120),
  fieldType: z.enum(FIELD_TYPES),
  required: z.boolean().default(false),
  uniqueValue: z.boolean().default(false),
  indexed: z.boolean().default(false),
  searchable: z.boolean().default(true),
  localized: z.boolean().default(false),
  defaultValue: z.unknown().optional(),
  validationRules: z.record(z.string(), z.unknown()).default({}),
  relationConfig: z
    .object({
      targetEntityUid: Slug,
      cardinality: z.enum(CARDINALITIES),
      inverseField: Slug.optional(),
      onDelete: z.enum(['unlink', 'restrict']).default('unlink'),
    })
    .nullable()
    .optional(),
  uiHints: z.record(z.string(), z.unknown()).default({}),
  position: z.number().int().min(0).default(0),
  tabName: z.string().max(120).nullable().optional(), widthPct: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]).default(100),
  conditionJson: z.unknown().optional(), helpText: z.string().max(2000).nullable().optional(), reusableFieldId: z.string().uuid().nullable().optional(),
})

export const BlueprintEntitySchema = z.object({
  uid: Slug,
  displayName: z.string().trim().min(1).max(120),
  singularName: z.string().trim().min(1).max(120),
  pluralName: z.string().trim().min(1).max(120),
  kind: z.enum(['collection', 'single']).default('collection'),
  icon: z.string().trim().max(64).default('layers'),
  description: z.string().trim().max(2000).nullable().optional(),
  slugField: Slug.nullable().optional(),
  pathPattern: z.string().nullable().optional(),
  hasGeo: z.boolean().default(false),
  draftAndPublish: z.boolean().default(true),
  i18nEnabled: z.boolean().default(false),
  config: z.record(z.string(), z.unknown()).default({}),
  fields: z.array(BlueprintFieldSchema).max(100).default([]),
})

import { BlueprintCardSchema, BlueprintViewSchema, BlueprintPageSchema, SeedDocumentSchema } from './blueprint-presentation.schema.js'

export const BlueprintComponentSchema = z.object({
  uid: Slug,
  displayName: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  fields: z.array(BlueprintFieldSchema).max(50).default([]),
})

export const BlueprintSchema = z.object({
  site: z.object({
    slug: Slug,
    name: z.string().trim().min(1).max(120),
    domain: z.string().trim().min(3).max(255).nullable().optional(),
    defaultLocale: z.string().max(10).default('fr'),
    locales: z.array(z.string().max(10)).min(1).default(['fr']),
    themeTokens: z.record(z.string(), z.unknown()).default({}),
    siteVariables: z.record(z.string(), z.unknown()).default({}),
    navigation: z.array(z.unknown()).default([]),
    seoDefaults: z.record(z.string(), z.unknown()).default({}),
    status: z.enum(['draft', 'published', 'archived']).default('published'),
    domains: z.array(z.object({ hostname: z.string().trim().min(3).max(255), role: z.enum(['primary', 'alias', 'preview', 'api']).default('alias'), redirectToPrimary: z.boolean().default(false) })).max(20).default([]),
  }),
  entityTypes: z.array(BlueprintEntitySchema).max(50).default([]),
  components: z.array(BlueprintComponentSchema).max(50).default([]),
  cardTemplates: z.array(BlueprintCardSchema).max(100).default([]),
  views: z.array(BlueprintViewSchema).max(50).default([]),
  pages: z.array(BlueprintPageSchema).max(50).default([]),
  globalRegions: z.array(z.record(z.string(), z.unknown())).optional(),
  taxonomies: z.array(z.record(z.string(), z.unknown())).optional(),
  seedDocuments: z.array(SeedDocumentSchema).max(200).default([]),
  forms: z.array(z.object({ uid: Slug, name: z.string().min(1), entityUid: Slug.nullable().optional(), fields: z.array(z.record(z.string(), z.unknown())).optional(), honeypot: z.string().optional(), status: z.string().optional(), steps: z.array(z.unknown()).optional(), contentMapping: z.unknown().optional(), accessPolicy: z.unknown().optional(), moderationEnabled: z.boolean().optional() })).optional(),
})

export const BlueprintRequestSchema = z.object({
  dryRun: z.boolean().default(false),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  strategy: z.enum(['upsert', 'replace_presentation']).default('upsert'),
  blueprint: BlueprintSchema,
})

export type Blueprint = z.infer<typeof BlueprintSchema>
export type BlueprintRequest = z.infer<typeof BlueprintRequestSchema>
