import { z } from 'zod'
import { CARDINALITIES, FIELD_TYPES, UID_REGEX } from '../registry/registry.types.js'

export const SlugSchema = z.string().trim().regex(UID_REGEX, 'Slug : [a-z0-9-], commençant par une lettre.')

export const SiteInputSchema = z.object({
  slug: SlugSchema,
  name: z.string().trim().min(1).max(120),
  domain: z.string().trim().min(3).max(255).optional().nullable(),
  defaultLocale: z.string().trim().min(2).max(10).default('fr'),
  locales: z.array(z.string().trim().min(2).max(10)).min(1).default(['fr']),
  themeTokens: z.record(z.string(), z.unknown()).default({}),
  siteVariables: z.record(z.string(), z.unknown()).default({}),
  navigation: z.array(z.unknown()).default([]),
  seoDefaults: z.record(z.string(), z.unknown()).default({}),
  preferences: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
})

export const SitePatchSchema = SiteInputSchema.partial()

export const RelationConfigSchema = z.object({
  targetEntityUid: SlugSchema,
  cardinality: z.enum(CARDINALITIES),
  inverseField: z.string().trim().regex(UID_REGEX).optional(),
  onDelete: z.enum(['unlink', 'restrict']).default('unlink'),
})

export const FieldInputSchema = z.object({
  name: z.string().trim().regex(UID_REGEX, 'Nom de champ : [a-z0-9-], commençant par une lettre.'),
  label: z.string().trim().min(1).max(120),
  fieldType: z.enum(FIELD_TYPES),
  required: z.boolean().default(false),
  uniqueValue: z.boolean().default(false),
  indexed: z.boolean().default(false),
  searchable: z.boolean().default(true),
  localized: z.boolean().default(false),
  defaultValue: z.unknown().optional(),
  validationRules: z.record(z.string(), z.unknown()).default({}),
  relationConfig: RelationConfigSchema.nullable().optional(),
  uiHints: z.record(z.string(), z.unknown()).default({}),
  position: z.number().int().min(0).default(0),
  private: z.boolean().default(false),
  configurable: z.boolean().default(true),
  tabName: z.string().max(120).nullable().optional(), widthPct: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]).default(100),
  conditionJson: z.unknown().optional(), helpText: z.string().max(2000).nullable().optional(), reusableFieldId: z.string().uuid().nullable().optional(),
})

export const FieldPatchSchema = FieldInputSchema.partial().omit({ name: true, fieldType: true })

export const EntityTypeInputSchema = z.object({
  uid: SlugSchema,
  displayName: z.string().trim().min(1).max(120),
  singularName: z.string().trim().min(1).max(120),
  pluralName: z.string().trim().min(1).max(120),
  kind: z.enum(['collection', 'single']).default('collection'),
  icon: z.string().trim().max(64).default('layers'),
  description: z.string().trim().max(2000).nullable().optional(),
  slugField: z.string().trim().regex(UID_REGEX).nullable().optional(),
  hasGeo: z.boolean().default(false),
  draftAndPublish: z.boolean().default(true),
  i18nEnabled: z.boolean().default(false),
  config: z.record(z.string(), z.unknown()).default({}),
  groupId: z.string().uuid().nullable().optional(),
  mainField: z.string().nullable().optional(),
  listConfig: z.record(z.string(), z.unknown()).default({}),
  editConfig: z.record(z.string(), z.unknown()).default({}),
  pathPattern: z.string().max(512).nullable().optional(),
  fields: z.array(FieldInputSchema).max(100).default([]),
})

export const EntityTypePatchSchema = EntityTypeInputSchema.partial().omit({ uid: true, fields: true })
