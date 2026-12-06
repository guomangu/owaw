import { z } from 'zod'
import { SlugSchema } from './admin/admin-schemas.js'

export const SlotsSchema = z.record(z.string(), z.array(z.record(z.string(), z.unknown()))).default({})

export const CardInputSchema = z.object({
  uid: SlugSchema,
  name: z.string().trim().min(1).max(120),
  entityUid: SlugSchema,
  defaultDepth: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  layoutVariant: z.enum(['stack', 'row', 'hero', 'compact', 'map_pin', 'kanban']).default('stack'),
  slots: SlotsSchema,
  styleConfig: z.record(z.string(), z.unknown()).default({}),
  interactionConfig: z.record(z.string(), z.unknown()).default({}),
})

export const ViewInputSchema = z.object({
  uid: SlugSchema,
  name: z.string().trim().min(1).max(120),
  entityUid: SlugSchema,
  queryConfig: z.record(z.string(), z.unknown()).default({}),
  exposedFilters: z.array(z.record(z.string(), z.unknown())).default([]),
  displayMode: z.enum(['grid', 'list', 'map', 'table', 'kanban', 'carousel']).default('grid'),
  // '' = aucune carte liée pour l'instant (le Studio envoie '' tant qu'aucun modèle de carte n'existe).
  cardTemplateUid: z.union([SlugSchema, z.literal('')]).default(''),
  layoutConfig: z.record(z.string(), z.unknown()).default({}),
  cacheTtlSec: z.number().int().min(0).max(86_400).default(60),
  filterLogic: z.enum(['AND', 'OR']).default('AND'),
  contextualFilters: z.array(z.record(z.string(), z.unknown())).default([]),
  viewMode: z.string().default('card'),
  paginationConfig: z.record(z.string(), z.unknown()).default({ mode: 'limit', limit: 20 }),
})

export const PageInputSchema = z.object({
  slug: SlugSchema,
  path: z.string().trim().regex(/^\/[a-z0-9\-:/]*$/, 'Chemin invalide.'),
  title: z.string().trim().min(1).max(200),
  pageKind: z.enum(['static', 'collection', 'entity_detail']).default('static'),
  boundEntityUid: SlugSchema.nullable().optional(),
  blocks: z.array(z.record(z.string(), z.unknown())).default([]),
  tree: z.array(z.record(z.string(), z.unknown())).optional(),
  seo: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['draft', 'published']).default('draft'),
  locale: z.string().max(10).default('fr'),
})
