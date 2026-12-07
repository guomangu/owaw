import { FIELD_TYPES } from '../registry/registry.types.js'
import type { EntityTypeDef } from '../registry/registry.types.js'
import { OPENAPI_SYSTEM_PATHS } from './openapi-paths.js'
import { OPENAPI_FEATURE_PATHS } from './openapi-feature-paths.js'
import { OPENAPI_FEATURE_PATHS_V2 } from './openapi-feature-paths-v2.js'
import { OPENAPI_FEATURE_PATHS_V3 } from './openapi-feature-paths-v3.js'
import { OPENAPI_FEATURE_PATHS_V4 } from './openapi-feature-paths-v4.js'
import { OPENAPI_FEATURE_PATHS_V6 } from './openapi-feature-paths-v6.js'

const JSON_TYPE: Record<string, Record<string, unknown>> = {
  string: { type: 'string' },
  text: { type: 'string' },
  richtext: { type: 'object', description: 'AST Rich-Text versionné' },
  number: { type: 'number' },
  integer: { type: 'integer' },
  boolean: { type: 'boolean' },
  date: { type: 'string', format: 'date' },
  datetime: { type: 'string', format: 'date-time' },
  email: { type: 'string', format: 'email' },
  url: { type: 'string', format: 'uri' },
  slug: { type: 'string' },
  enum: { type: 'string' },
  media: { type: 'string', format: 'uuid' },
  geo_point: { type: 'object', properties: { lat: { type: 'number' }, lng: { type: 'number' }, label: { type: 'string' } } },
  relation: { type: 'string', description: 'document id ou slug, résolu via cms_document_relations' },
  component: { type: 'object' },
  blocks: { type: 'array', items: { type: 'object' } },
  json: {},
  computed: {},
}

/** Spécification OpenAPI 3.1 dynamique (routes système complètes + schémas JSON des entités). */
export function generateOpenApi(siteSlug: string | undefined, entityTypes: EntityTypeDef[] = []) {
  const schemas: Record<string, unknown> = {}
  for (const entity of entityTypes) {
    const properties: Record<string, unknown> = {}
    for (const field of entity.fields) {
      if (!FIELD_TYPES.includes(field.fieldType)) continue
      properties[field.name] = { ...(JSON_TYPE[field.fieldType] ?? {}), description: field.label }
    }
    schemas[`Data_${entity.uid}`] = {
      type: 'object',
      properties,
      required: entity.fields.filter((f) => f.required && f.fieldType !== 'relation' && f.fieldType !== 'computed').map((f) => f.name),
    }
  }
  return {
    openapi: '3.1.0',
    info: { title: siteSlug ? `RealStack CMS — ${siteSlug}` : 'RealStack CMS', version: '1.0.0' },
    paths: { ...OPENAPI_SYSTEM_PATHS, ...OPENAPI_FEATURE_PATHS, ...OPENAPI_FEATURE_PATHS_V2, ...OPENAPI_FEATURE_PATHS_V3, ...OPENAPI_FEATURE_PATHS_V4, ...OPENAPI_FEATURE_PATHS_V6 },
    components: { schemas },
  }
}
