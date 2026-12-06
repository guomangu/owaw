import type { SiteSchema } from '../registry/registry.types.js'

const TS_TYPE: Record<string, string> = {
  string: 'string',
  text: 'string',
  richtext: 'string',
  number: 'number',
  integer: 'number',
  boolean: 'boolean',
  date: 'string',
  datetime: 'string',
  email: 'string',
  url: 'string',
  slug: 'string',
  enum: 'string',
  media: 'string | null',
  geo_point: '{ lat: number; lng: number } | null',
  relation: 'string[]',
  json: 'unknown',
  computed: 'unknown',
  component: 'Record<string, unknown>',
  blocks: 'Array<Record<string, unknown>>',
  decimal: 'number',
  biginteger: 'string',
  time: 'string',
  password: 'string',
  color: 'string',
  taxonomy: 'string | string[]',
}

function fieldTsType(field: SiteSchema['entityTypes'][number]['fields'][number]): string {
  const values = field.validationRules?.enumValues
  if (field.fieldType === 'enum' && Array.isArray(values)) {
    const strings = values.filter((value): value is string => typeof value === 'string')
    if (strings.length > 0) return strings.map((value) => JSON.stringify(value)).join(' | ')
  }
  return TS_TYPE[field.fieldType] ?? 'unknown'
}

/** uid -> PascalCase (ex. blog_post -> BlogPost). */
export function pascalCase(uid: string): string {
  return (
    uid
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join('') || 'Entity'
  )
}

const CLIENT_LINES = [
  'export interface CmsClientOptions { baseUrl: string; token?: string; site: string }',
  'export function createCmsClient(opts: CmsClientOptions) {',
  "  const headers = (): Record<string, string> => {",
  "    const h: Record<string, string> = { 'content-type': 'application/json' }",
  "    if (opts.token) h['authorization'] = 'Bearer ' + opts.token",
  '    return h',
  '  }',
  '  const req = async <T>(method: string, path: string, body?: unknown): Promise<T> => {',
  '    const res = await fetch(opts.baseUrl + path, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) })',
  "    if (!res.ok) throw new Error('CMS ' + res.status + ' ' + method + ' ' + path)",
  '    return (await res.json()) as T',
  '  }',
  '  const base = "/api/v1/cms/" + opts.site + "/"',
  '  return {',
  '    list: <T = DocumentEnvelope>(entityUid: string, query?: Record<string, unknown>) => req<Page<T>>("POST", base + entityUid + "/query", query ?? {})',
  '    get: <T = DocumentEnvelope>(entityUid: string, id: string) => req<T>("GET", base + entityUid + "/" + id)',
  '    create: (entityUid: string, data: Record<string, unknown>) => req("POST", base + entityUid, { data })',
  '    update: (entityUid: string, id: string, data: Record<string, unknown>) => req("PATCH", base + entityUid + "/" + id, { data })',
  '    publish: (entityUid: string, id: string) => req("POST", base + entityUid + "/" + id + "/publish", {})',
  '    delete: (entityUid: string, id: string) => req("DELETE", base + entityUid + "/" + id)',
  '    render: (path: string) => req("GET", "/api/v1/render/" + opts.site + "/resolve?path=" + encodeURIComponent(path))',
  '  }',
  '}',
]

/** Génère un SDK TypeScript autonome (Web + React Native/Expo, fetch uniquement) pour un site. */
export function generateSdk(siteSlug: string, schema: SiteSchema): string {
  const out: string[] = [
    `// SDK généré automatiquement pour le site "${siteSlug}" — ne pas éditer à la main.`,
    `// Source : GET /api/v1/ai/sdk/${siteSlug} (RealStackCMS).`,
    'export interface DocumentEnvelope<T = Record<string, unknown>> {',
    '  id: string; documentId: string; slug: string | null; locale: string; status: string',
    '  data: T; relations: Record<string, unknown>; version: number; createdAt: string; updatedAt: string',
    '}',
    'export interface Page<T> { items: DocumentEnvelope<T>[]; total: number; limit: number; offset: number }',
  ]
  for (const entity of schema.entityTypes) {
    const name = pascalCase(entity.uid)
    out.push(`export interface ${name}Data {`)
    const fields = entity.fields.map((f) => `  ${JSON.stringify(f.name)}?: ${fieldTsType(f)}`)
    out.push(fields.length > 0 ? fields.join('\n') : '  [key: string]: unknown')
    out.push('}')
    out.push(`export type ${name} = DocumentEnvelope<${name}Data>`)
  }
  out.push(...CLIENT_LINES)
  return out.join('\n') + '\n'
}
