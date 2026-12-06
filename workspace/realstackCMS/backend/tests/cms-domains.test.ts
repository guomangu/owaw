import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createMemoryTagCache } from '../src/cms/cache/tag-cache.js'
import { normalizeHostname, normalizeHostnameSafe } from '../src/cms/domains/domain.types.js'
import { createDomain, setPrimaryDomain, verifyDomainNow } from '../src/cms/domains/domain-service.js'
import { verifyDomainOwnership, type DnsResolver } from '../src/cms/domains/domain-verifier.js'
import type { DomainDef } from '../src/cms/domains/domain.types.js'
import { createMemoryDomainStore } from './helpers/memory-domain-store.js'
import { ApiError } from '../src/lib/errors.js'
import { createMemoryStores } from './helpers/memory-stores.js'

const fakeResolver = (opts: { txt?: string[][]; cname?: string[]; a?: string[] }): DnsResolver => ({
  resolveTxt: async () => opts.txt ?? [],
  resolveCname: async () => opts.cname ?? [],
  resolve4: async () => opts.a ?? [],
})

function depsWith(overrides: { resolver?: DnsResolver; cnameTarget?: string } = {}) {
  const sites = createMemoryStores().sites
  const domains = createMemoryDomainStore()
  const tagCache = createMemoryTagCache()
  return { sites, domains, tagCache, resolver: overrides.resolver, cnameTarget: overrides.cnameTarget }
}

describe('normalisation des hôtes', () => {
  it('minuscules, sans schéma/port/slash, domaine valide requis', () => {
    assert.equal(normalizeHostname(' HTTPS://WWW.MonSite.CH:443/chemin '), 'www.monsite.ch')
    assert.equal(normalizeHostnameSafe('pas un host!!'), null)
    assert.equal(normalizeHostnameSafe(undefined), null)
    assert.throws(() => normalizeHostname('localhost'), (e: unknown) => e instanceof ApiError && e.code === 'INVALID_HOSTNAME')
  })
})

describe('service domaines', () => {
  it('crée un domaine avec jeton + instructions DNS, 404 site inconnu, 409 doublon', async () => {
    const deps = depsWith()
    const site = await deps.sites.create({ slug: 'demo', name: 'Démo' })
    assert.equal(site.slug, 'demo')

    const { domain, dnsInstructions } = await createDomain(deps, 'demo', { hostname: 'WWW.Demo.ch' })
    assert.equal(domain.hostname, 'www.demo.ch')
    assert.match(domain.verificationToken, /^rsk_verify_/)
    assert.equal(dnsInstructions.txt.name, `_realstack-verify.www.demo.ch`)
    assert.equal(dnsInstructions.txt.value, domain.verificationToken)

    await assert.rejects(() => createDomain(deps, 'demo', { hostname: 'www.demo.ch' }), (e: unknown) => e instanceof ApiError && e.code === 'DOMAIN_CONFLICT')
    await assert.rejects(() => createDomain(deps, 'inconnu', { hostname: 'a.inconnu.ch' }), (e: unknown) => e instanceof ApiError && e.code === 'SITE_NOT_FOUND')
  })

  it('vérifie le DNS (TXT + CNAME cible) et met à jour le statut', async () => {
    const deps = depsWith({ cnameTarget: 'cms.example.net' })
    await deps.sites.create({ slug: 'demo', name: 'Démo' })
    const { domain } = await createDomain(deps, 'demo', { hostname: 'www.demo.ch' })

    const bad = await verifyDomainNow(deps, domain.id, {
      resolver: fakeResolver({ txt: [['rsk_verify_autre']], cname: ['cms.example.net'] }),
    })
    assert.equal(bad.dnsStatus, 'failed')

    const ok = await verifyDomainNow(deps, domain.id, {
      resolver: fakeResolver({ txt: [[domain.verificationToken]], cname: ['cms.example.net.'] }),
    })
    assert.equal(ok.dnsStatus, 'verified')
    assert.ok(ok.verifiedAt)
  })

  it('setPrimary bascule le rôle en transaction (un seul primary)', async () => {
    const deps = depsWith()
    const site = await deps.sites.create({ slug: 'demo', name: 'Démo' })
    const a = await createDomain(deps, 'demo', { hostname: 'a.demo.ch', role: 'primary' })
    const b = await createDomain(deps, 'demo', { hostname: 'b.demo.ch' })
    const primary = await setPrimaryDomain(deps, site.id, b.domain.id)
    assert.equal(primary.hostname, 'b.demo.ch')
    assert.equal((await deps.domains.findById(a.domain.id))?.role, 'alias')
    assert.equal((await deps.domains.findPrimary(site.id))?.hostname, 'b.demo.ch')
  })
})

describe('verifyDomainOwnership (unitaire)', () => {
  const domain = { verificationToken: 'tok123' } as DomainDef
  it('ok si TXT contient le jeton et CNAME pointe la cible', async () => {
    const res = await verifyDomainOwnership({ ...domain, hostname: 'x.ch' }, {
      resolver: fakeResolver({ txt: [['prefix', 'tok123']], cname: ['target.example.'] }),
      cnameTarget: 'target.example',
    })
    assert.equal(res.ok, true)
  })
  it('échoue si TXT absent ou CNAME ailleurs', async () => {
    assert.equal((await verifyDomainOwnership({ ...domain, hostname: 'x.ch' }, { resolver: fakeResolver({}) })).ok, false)
    assert.equal(
      (await verifyDomainOwnership({ ...domain, hostname: 'x.ch' }, {
        resolver: fakeResolver({ txt: [['tok123']], cname: ['autre.example.'] }),
        cnameTarget: 'target.example',
      })).ok,
      false
    )
  })
})

describe('HTTP domaines (routes admin + resolver + tls-ask)', () => {
  function buildApp(extra: { secret?: string; resolver?: DnsResolver } = {}) {
    const deps = depsWith({ resolver: extra.resolver })
    const app = createApp({
      domainResolver: { domains: deps.domains },
      internalTls: { domains: deps.domains, secret: extra.secret },
      adminDomains: { sites: deps.sites, domains: deps.domains, tagCache: deps.tagCache },
      corsOrigins: ['http://localhost:8081'],
    })
    return { app, deps }
  }

  it('CRUD admin + verify + primary via HTTP', async () => {
    const { app, deps } = buildApp({ resolver: fakeResolver({}) })
    await deps.sites.create({ slug: 'demo', name: 'Démo' })

    const created = await app.request('/api/v1/admin/sites/demo/domains', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hostname: 'www.demo.ch', role: 'primary' }),
    })
    assert.equal(created.status, 201)
    const { domain, dnsInstructions } = (await created.json()) as never as { domain: DomainDef; dnsInstructions: { txt: { name: string; value: string } } }
    assert.equal(domain.role, 'primary')
    assert.ok(dnsInstructions.txt.value.startsWith('rsk_verify_'))

    const list = await app.request('/api/v1/admin/sites/demo/domains')
    assert.equal(((await list.json()) as { items: DomainDef[] }).items.length, 1)

    const ver = await app.request(`/api/v1/admin/sites/demo/domains/${domain.id}/verify`, { method: 'POST' })
    assert.equal(((await ver.json()) as DomainDef).dnsStatus, 'failed')

    const alias = await app.request('/api/v1/admin/sites/demo/domains', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hostname: 'blog.demo.ch', redirectToPrimary: true }),
    })
    const aliasDomain = ((await alias.json()) as never as { domain: DomainDef }).domain
    const primary = await app.request(`/api/v1/admin/sites/demo/domains/${aliasDomain.id}/primary`, { method: 'PATCH' })
    assert.equal(((await primary.json()) as DomainDef).role, 'primary')

    const del = await app.request(`/api/v1/admin/sites/demo/domains/${aliasDomain.id}`, { method: 'DELETE' })
    assert.equal(del.status, 200)
  })

  it('middleware Host : 301 vers le primary (chemin+query conservés) puis CORS dynamique', async () => {
    const { app, deps } = buildApp()
    const site = await deps.sites.create({ slug: 'demo', name: 'Démo' })
    await createDomain(deps, 'demo', { hostname: 'www.demo.ch', role: 'primary' })
    const { domain: alias } = await createDomain(deps, 'demo', { hostname: 'blog.demo.ch', redirectToPrimary: true })
    assert.equal(alias.redirectToPrimary, true)

    const res = await app.request('/s/demo/page?x=1', { headers: { Host: 'blog.demo.ch' } })
    assert.equal(res.status, 301)
    assert.equal(res.headers.get('location'), 'https://www.demo.ch/s/demo/page?x=1')

    const ok = await app.request('/', { headers: { Host: 'www.demo.ch', Origin: 'https://www.demo.ch' } })
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://www.demo.ch')

    const unknown = await app.request('/', { headers: { Host: 'inconnu.example', Origin: 'https://inconnu.example' } })
    assert.equal(unknown.headers.get('access-control-allow-origin'), null)
    assert.ok(site.id)
  })

  it('tls-ask : 200 si vérifié, 403 sinon, secret timing-safe optionnel', async () => {
    const resolver = fakeResolver({})
    const { app, deps } = buildApp({ resolver, secret: 's3cret' })
    await deps.sites.create({ slug: 'demo', name: 'Démo' })
    const { domain } = await createDomain(deps, 'demo', { hostname: 'www.demo.ch' })

    assert.equal((await app.request('/internal/tls-ask?domain=www.demo.ch')).status, 403) // pas de secret fourni
    assert.equal(
      (await app.request('/internal/tls-ask?domain=www.demo.ch', { headers: { 'x-internal-secret': 'faux' } })).status,
      403
    )
    assert.equal(
      (await app.request('/internal/tls-ask?domain=www.demo.ch', { headers: { 'x-internal-secret': 's3cret' } })).status,
      403 // dns pending
    )
    await verifyDomainNow(deps, domain.id, {
      resolver: fakeResolver({ txt: [[domain.verificationToken]] }),
    })
    const ok = await app.request('/internal/tls-ask?domain=www.demo.ch', { headers: { 'x-internal-secret': 's3cret' } })
    assert.equal(ok.status, 200)
  })
})
