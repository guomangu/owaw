import { z } from 'zod'
import { UID_REGEX } from '../registry/registry.types.js'

const Slug = z.string().trim().regex(UID_REGEX)

export const BlueprintCardSchema = z.object({
  uid: Slug,
  name: z.string().trim().min(1).max(120),
  entityUid: Slug,
  defaultDepth: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  layoutVariant: z.enum(['stack', 'row', 'hero', 'compact', 'map_pin', 'kanban']).default('stack'),
  slots: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))).default({}),
  styleConfig: z.record(z.string(), z.unknown()).default({}),
  interactionConfig: z.record(z.string(), z.unknown()).default({}),
})

export const BlueprintViewSchema = z.object({
  uid: Slug,
  name: z.string().trim().min(1).max(120),
  entityUid: Slug,
  queryConfig: z.record(z.string(), z.unknown()).default({}),
  exposedFilters: z.array(z.record(z.string(), z.unknown())).default([]),
  displayMode: z.enum(['grid', 'list', 'map', 'table', 'kanban', 'carousel']).default('grid'),
  cardTemplateUid: Slug,
  layoutConfig: z.record(z.string(), z.unknown()).default({}),
  cacheTtlSec: z.number().int().min(0).max(86_400).default(60),
  filterLogic: z.enum(['AND', 'OR']).optional(),
  viewMode: z.string().optional(),
})

export const BlueprintPageSchema = z.object({
  slug: Slug,
  path: z.string().trim().regex(/^\/[a-z0-9\-:/]*$/),
  title: z.string().trim().min(1).max(200),
  pageKind: z.enum(['static', 'collection', 'entity_detail']).default('static'),
  boundEntityUid: Slug.nullable().optional(),
  blocks: z.array(z.record(z.string(), z.unknown())).default([]),
  tree: z.array(z.record(z.string(), z.unknown())).optional(),
  seo: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['draft', 'published']).default('published'),
  locale: z.string().max(10).default('fr'),
})

export const SeedDocumentSchema = z.object({
  ref: Slug.optional(),
  entityUid: Slug,
  data: z.record(z.string(), z.unknown()).default({}),
  slug: z.string().max(160).nullable().optional(),
  status: z.enum(['draft', 'review', 'scheduled', 'published', 'archived']).default('published'),
  locale: z.string().max(10).default('fr'),
  relations: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
})

