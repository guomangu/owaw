import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import { generateSdk, pascalCase } from '../src/cms/ai/sdk-generator.js'
import { isPreviewEvent } from '../src/routes/cms-realtime.js'
import { createCmsContext } from '../src/cms/cms-context.js'
import type { SiteSchema } from '../src/cms/registry/registry.types.js'
import { createMemoryStores } from './helpers/memory-stores.js'

const fakeSchema: SiteSchema = {
  site: { id: 's1', slug: 'demo', name: 'Démo', domain: null, defaultLocale: 'fr', locales: ['fr'], themeTokens: {}, navigation: [], seoDefaults: {}, status: 'published' },
  entityTypes: [
    {
      id: 'e1',
      siteId: 's1',
      uid: 'blog_post',
      displayName: 'Article',
      singularName: 'article',
      pluralName: 'articles',
      fields: [
        { id: 'f1', entityTypeId: 'e1', name: 'title', label: 'Titre', fieldType: 'string', required: true, uniqueValue: false, indexed: true, searchable: true, localized: true, defaultValue: null, validationRules: {}, relationConfig: null, uiHints: {}, position: 0 },
        { id: 'f2', entityTypeId: 'e1', name: 'cover', label: 'Couverture', fieldType: 'media', required: false, uniqueValue: false, indexed: false, searchable: false, localized: false, defaultValue: null, validationRules: {}, relationConfig: null, uiHints: {}, position: 1 },
        { id: 'f3', entityTypeId: 'e1', name: 'location', label: 'Lieu', fieldType: 'geo_point', required: false, uniqueValue: false, indexed: true, searchable: false, localized: false, defaultValue: null, validationRules: {}, relationConfig: null, uiHints: {}, position: 2 },
      ],
    },
  ],
}

describe('générateur de SDK TypeScript', () => {
  it('pascalCase convertit les uid', () => {
    assert.equal(pascalCase('blog_post'), 'BlogPost')
    assert.equal(pascalCase('article'), 'Article')
  })

  it('génère interfaces par entité + client fetch compatible Web/Expo', () => {
    const sdk = generateSdk('demo', fakeSchema)
    assert.match(sdk, /export interface BlogPostData/)
    assert.match(sdk, /"title"\?: string/)
    assert.match(sdk, /"cover"\?: string \| null/)
    assert.match(sdk, /"location"\?: \{ lat: number; lng: number \} \| null/)
    assert.match(sdk, /export type BlogPost = DocumentEnvelope<BlogPostData>/)
    assert.match(sdk, /export function createCmsClient\(opts: CmsClientOptions\)/)
    assert.match(sdk, /fetch\(opts\.baseUrl \+ path/)
    assert.match(sdk, /\/api\/v1\/cms\//)
    assert.match(sdk, /\/api\/v1\/render\//)
    // pas de dépendance externe : uniquement fetch + types
    assert.doesNotMatch(sdk, /require\(|from 'react/)
  })

  it('génère des unions enum littérales et les types component/blocks', () => {
    const schema: SiteSchema = {
      ...fakeSchema,
      entityTypes: [{
        ...fakeSchema.entityTypes[0]!,
        fields: [
          { ...fakeSchema.entityTypes[0]!.fields[0]!, name: 'status', fieldType: 'enum', validationRules: { enumValues: ['draft', 'published'] } },
          { ...fakeSchema.entityTypes[0]!.fields[0]!, name: 'emptyStatus', fieldType: 'enum', validationRules: { enumValues: [] } },
          { ...fakeSchema.entityTypes[0]!.fields[0]!, name: 'missingStatus', fieldType: 'enum', validationRules: {} },
          { ...fakeSchema.entityTypes[0]!.fields[0]!, name: 'metadata', fieldType: 'component' },
          { ...fakeSchema.entityTypes[0]!.fields[0]!, name: 'sections', fieldType: 'blocks' },
        ],
      }],
    }
    const sdk = generateSdk('demo', schema)
    assert.match(sdk, /"status"\?: "draft" \| "published"/)
    assert.match(sdk, /"emptyStatus"\?: string/)
    assert.match(sdk, /"missingStatus"\?: string/)
    assert.match(sdk, /"metadata"\?: Record<string, unknown>/)
    assert.match(sdk, /"sections"\?: Array<Record<string, unknown>>/)
  })

  it('GET /api/v1/ai/sdk/:siteSlug renvoie le SDK (404 si site inconnu)', async () => {
    const m = createMemoryStores()
    const cms = createCmsContext({ sites: m.sites, entities: m.entities, fields: m.fields })
    await m.sites.create({ slug: 'demo', name: 'Démo' })
    await cms.schemaService.createEntity((await m.sites.findBySlug('demo'))!.id, { uid: 'article', displayName: 'Article', singularName: 'article', pluralName: 'articles' }, [
      { name: 'title', label: 'Titre', fieldType: 'string' },
    ] as never)
    const app = createApp({ ai: { ...cms } })
    const res = await app.request('/api/v1/ai/sdk/demo')
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') ?? '', /typescript/)
    const body = await res.text()
    assert.match(body, /export interface ArticleData/)
    assert.match(body, /createCmsClient/)
    assert.equal((await app.request('/api/v1/ai/sdk/inconnu')).status, 404)
  })
})

describe('Live Preview SSE', () => {
  it('isPreviewEvent filtre les événements du canal', () => {
    assert.equal(isPreviewEvent('preview.updated'), true)
    assert.equal(isPreviewEvent('document.updated'), true)
    assert.equal(isPreviewEvent('document.deleted'), false)
  })

  it('flux SSE : heartbeat puis preview.updated du bon site uniquement, 401 sans token quand exigé', async () => {
    const m = createMemoryStores()
    const events = createEventBus()
    await m.sites.create({ slug: 'demo', name: 'Démo' })
    const site = (await m.sites.findBySlug('demo'))!

    const app = createApp({ realtime: { sites: m.sites, events, heartbeatMs: 20 } })
    const res = await app.request('/api/v1/realtime/preview?siteSlug=demo')
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/)

    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    const readChunk = async (timeoutMs = 2_000): Promise<string> => {
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout SSE')), timeoutMs))
      const { value } = await Promise.race([reader.read(), timeout])
      return decoder.decode(value)
    }

    const first = await readChunk()
    assert.match(first, /event: heartbeat/)

    await events.emit({ type: 'preview.updated', siteId: 'autre-site', documentId: 'x' })
    await events.emit({ type: 'preview.updated', siteId: site.id, documentId: 'd1', entityUid: 'article' })
    const second = await readChunk()
    assert.match(second, /event: preview\.updated/)
    assert.match(second, /"documentId":"d1"/)
    assert.match(second, /"entityUid":"article"/)
    await reader.cancel()

    // token exigé : 401 sans, 200 avec
    const appTok = createApp({ realtime: { sites: m.sites, events, previewToken: 'tok123', heartbeatMs: 20 } })
    assert.equal((await appTok.request('/api/v1/realtime/preview?siteSlug=demo')).status, 401)
    const tokRes = await appTok.request('/api/v1/realtime/preview?siteSlug=demo&token=tok123')
    assert.equal(tokRes.status, 200)
    await tokRes.body?.cancel()
    assert.equal((await app.request('/api/v1/realtime/preview?siteSlug=inconnu')).status, 404)
  })
})
