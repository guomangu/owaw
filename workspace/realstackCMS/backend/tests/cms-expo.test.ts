import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createEventBus } from '../src/cms/events/event-bus.js'
import { buildAppConfig, signPreviewLink, verifyPreviewLink } from '../src/cms/expo/expo-service.js'
import { toSdui } from '../src/cms/expo/sdui-serializer.js'
import { buildUpdatesManifest, parseExpoHeaders, selectUpdate } from '../src/cms/expo/updates-protocol.js'
import type { ExpoAppDef, ExpoReleaseDef } from '../src/cms/expo/expo.types.js'
import type { RenderedPage } from '../src/cms/pages/page-renderer.js'
import { createMemoryExpoStore } from './helpers/memory-expo-store.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createMemoryDomainStore } from './helpers/memory-domain-store.js'

const appDef = (over: Partial<ExpoAppDef> = {}): ExpoAppDef => ({
  id: 'app1',
  siteId: 's1',
  slug: 'myapp',
  name: 'My App',
  iosBundleId: 'ch.example.myapp',
  androidPackage: 'ch.example.myapp',
  runtimeVersion: '1.0.0',
  branding: { primary: '#336699' },
  navigation: [],
  featureFlags: { newHome: true },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...over,
})

const releaseDef = (over: Partial<ExpoReleaseDef> = {}): ExpoReleaseDef => ({
  id: 'rel1',
  appId: 'app1',
  channel: 'production',
  runtimeVersion: '1.0.0',
  platform: 'all',
  bundleAssetId: 'media-uuid-1',
  assetsManifest: [{ key: 'icon.png' }],
  commitSha: 'abc123',
  notes: null,
  isActive: true,
  createdAt: new Date().toISOString(),
  ...over,
})

describe('expo-service (config + preview link)', () => {
  it('buildAppConfig : bundle ids + associatedDomains des domaines vérifiés', () => {
    const config = buildAppConfig(appDef(), 'demo', ['www.demo.ch', 'demo.ch']) as never as {
      expo: { ios: { bundleIdentifier: string; associatedDomains: string[] }; android: { package: string; intentFilters: { data: { host: string }[] }[] } }
    }
    assert.equal(config.expo.ios.bundleIdentifier, 'ch.example.myapp')
    assert.deepEqual(config.expo.ios.associatedDomains, ['applinks:www.demo.ch', 'applinks:demo.ch'])
    assert.equal(config.expo.android.package, 'ch.example.myapp')
    assert.equal(config.expo.android.intentFilters[0].data[0].host, 'www.demo.ch')
  })

  it('preview link signé : vérifié OK, expire, mauvaise signature refusée', () => {
    const now = 1_800_000_000_000
    const link = signPreviewLink('myapp', 'demo', 'secret', 600, now)
    assert.ok(verifyPreviewLink(link, 'myapp', 'demo', 'secret', now + 1000))
    assert.equal(verifyPreviewLink(link, 'myapp', 'demo', 'secret', now + 601_000), false) // expiré
    assert.equal(verifyPreviewLink(link, 'myapp', 'demo', 'autre', now + 1000), false)
    assert.equal(verifyPreviewLink('myapp://preview?site=demo&app=myapp&exp=9999999999&sig=bad', 'myapp', 'demo', 'secret', now), false)
  })
})

describe('protocole Expo Updates', () => {
  it('parse les en-têtes standard et sélectionne la bonne réponse', () => {
    const h = parseExpoHeaders({
      'expo-platform': 'ios',
      'expo-runtime-version': '1.0.0',
      'expo-channel-name': 'production',
      'expo-current-update-id': 'rel0',
    })
    assert.deepEqual(h, { platform: 'ios', runtimeVersion: '1.0.0', channel: 'production', currentUpdateId: 'rel0', protocolVersion: '0' })
    assert.equal(selectUpdate('relX', releaseDef()).kind, 'manifest')
    assert.equal((selectUpdate('relX', releaseDef()) as { release: ExpoReleaseDef }).release.id, 'rel1')
    assert.equal(selectUpdate('rel1', releaseDef({ id: 'rel1' })).kind, 'not-modified')
    assert.equal(selectUpdate(null, null).kind, 'no-update')
  })

  it('manifeste conforme : launchAsset + assets + extra, URL de bundle servie par le CMS', () => {
    const manifest = buildUpdatesManifest(releaseDef(), 'myapp', 'https://cms.example.com') as never as {
      id: string
      runtimeVersion: string
      launchAsset: { url: string }
      assets: { url: string }[]
      extra: { channel: string }
    }
    assert.equal(manifest.runtimeVersion, '1.0.0')
    assert.equal(manifest.launchAsset.url, 'https://cms.example.com/api/v1/media/media-uuid-1')
    assert.equal(manifest.assets[0].url, 'https://cms.example.com/api/v1/media/icon.png')
    assert.equal(manifest.extra.channel, 'production')
  })
})

describe('SDUI (sérialiseur déclaratif Expo)', () => {
  const rendered = {
    site: { id: 's1', slug: 'demo', name: 'Démo' },
    path: '/',
    page: {
      id: 'p1', siteId: 's1', slug: 'home', path: '/', title: 'Accueil', pageKind: 'static', boundEntityUid: null,
      blocks: [
        { type: 'hero', title: 'Bienvenue', text: 'Hello' },
        { type: 'view', viewUid: 'actus', title: 'Actus' },
        { type: 'richtext', text: '...', platforms: ['web'] } as never,
      ],
      seo: { title: 'Accueil' }, status: 'published', locale: 'fr', version: 1,
    },
    entity: null,
    routeParams: {},
    views: [{ uid: 'actus', displayMode: 'map', name: 'Carte', cardTemplateUid: 'c1', layoutConfig: {}, cacheTtlSec: 60 }],
    viewsData: { actus: { items: [{ id: 'd1' }], total: 1, limit: 50, offset: 0 } },
    cardTemplates: [],
    seo: { title: 'Accueil' },
    etag: '"x"',
  } as unknown as RenderedPage

  it('sérialise en arbre Screen avec composants natifs et filtre platforms', () => {
    const tree = toSdui(rendered, ['ios', 'android'])
    assert.equal(tree.type, 'Screen')
    assert.equal(tree.props.title, 'Accueil')
    const types = tree.children!.map((n) => n.type)
    assert.deepEqual(types, ['HeroCard', 'MapView']) // le bloc richtext réservé au web est masqué sur mobile
    assert.equal(tree.children![1].props.items.length, 1)
    const webTree = toSdui(rendered, ['web'])
    assert.deepEqual(webTree.children!.map((n) => n.type), ['HeroCard', 'MapView', 'RichText'])
  })
})

describe('HTTP hub Expo', () => {
  function build() {
    const m = createMemoryStores()
    const expo = createMemoryExpoStore()
    const domains = createMemoryDomainStore()
    const events = createEventBus()
    const app = createApp({ expo: { sites: m.sites, expo, domains, events, baseUrl: 'https://cms.example.com', previewSecret: 's3cret' } })
    return { app, m, expo, domains, events }
  }

  it('CRUD app + releases + rollback 1 clic + config + updates + preview-link', async () => {
    const { app, m, expo, domains, events } = build()
    await m.sites.create({ slug: 'demo', name: 'Démo' })
    const site = (await m.sites.findBySlug('demo'))!

    const created = await app.request('/api/v1/admin/sites/demo/expo/apps', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug: 'myapp', name: 'My App', iosBundleId: 'ch.example.myapp', androidPackage: 'ch.example.myapp' }),
    })
    assert.equal(created.status, 201)

    // domaine vérifié -> associé à l'app.config
    await domains.create(site.id, { hostname: 'www.demo.ch', role: 'primary', verificationToken: 'tok' })
    await domains.setDnsStatus((await domains.findByHostname('www.demo.ch'))!.id, 'verified', new Date())

    const config = await app.request('/api/v1/expo/myapp/config')
    assert.equal(config.status, 200)
    const cfg = (await config.json()) as never as { expo: { ios: { associatedDomains: string[] } } }
    assert.deepEqual(cfg.expo.ios.associatedDomains, ['applinks:www.demo.ch'])

    // releases + rollback
    const r1 = await app.request('/api/v1/admin/expo/apps/myapp/releases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ channel: 'production', runtimeVersion: '1.0.0', platform: 'all', commitSha: 'aaa' }),
    })
    assert.equal(r1.status, 201)
    const rel1 = (await r1.json()) as ExpoReleaseDef
    const r2 = await app.request('/api/v1/admin/expo/apps/myapp/releases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ channel: 'production', runtimeVersion: '1.0.0', platform: 'all', commitSha: 'bbb' }),
    })
    const rel2 = (await r2.json()) as ExpoReleaseDef
    assert.notEqual(rel1.id, rel2.id)

    const eventsSeen: string[] = []
    events.on('expo.release.published', (e) => eventsSeen.push(e.type))

    const rb = await app.request(`/api/v1/admin/expo/apps/myapp/releases/${rel1.id}/rollback`, { method: 'POST' })
    assert.equal(rb.status, 200)
    assert.equal(((await rb.json()) as ExpoReleaseDef).id, rel1.id)
    assert.equal((await expo.findActiveRelease('app1' in expo ? '' : (await expo.findAppBySlug(site.id, 'myapp'))!.id, {}))?.id, rel1.id)
    assert.deepEqual(eventsSeen, ['expo.release.published'])

    // updates protocol : manifeste pour une update inconnue, 304 si à jour, 204 si rien
    const upd = await app.request('/api/v1/expo/myapp/updates', { headers: { 'expo-platform': 'ios', 'expo-runtime-version': '1.0.0', 'expo-channel-name': 'production', 'expo-current-update-id': 'ancienne' } })
    assert.equal(upd.status, 200)
    assert.equal(upd.headers.get('expo-served-by'), 'realstack-cms')
    const manifest = (await upd.json()) as never as { id: string; launchAsset: { url: string } }
    assert.equal(manifest.id, rel1.id)
    assert.match(manifest.launchAsset.url, /^https:\/\/cms\.example\.com\/api\/v1\/media\//)

    const same = await app.request('/api/v1/expo/myapp/updates', { headers: { 'expo-current-update-id': rel1.id } })
    assert.equal(same.status, 304)

    // preview link signé
    const link = await app.request('/api/v1/admin/expo/apps/myapp/preview-link')
    const linkBody = (await link.json()) as { url: string }
    assert.ok(verifyPreviewLink(linkBody.url, 'myapp', 'demo', 's3cret'))

    assert.equal((await app.request('/api/v1/expo/inconnu/config')).status, 404)
  })
})
