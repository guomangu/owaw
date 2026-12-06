import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createMemoryAuthStore } from './helpers/memory-auth-store.js'
import { createMemoryStores } from './helpers/memory-stores.js'
import { createTestHasher } from '../src/cms/auth/password-hasher.js'
import { createUserAuthorizer, createCompositeAuthorizer } from '../src/cms/auth/user-authorizer.js'
import { createSession, hashToken, refreshSession, revokeByAccessToken } from '../src/cms/auth/session-service.js'
import { applyFieldRules, assertFieldsWritable, rowAllowed } from '../src/cms/auth/field-row-rules.js'
import { createOidcState, verifyOidcState, buildAuthorizationUrl, type OidcDiscovery } from '../src/cms/auth/oidc-client.js'
import { createMemoryRateLimiter } from '../src/lib/rate-limit.js'
import { ApiError } from '../src/lib/errors.js'

function buildApp() {
  const users = createMemoryAuthStore()
  const m = createMemoryStores()
  const hasher = createTestHasher()
  const app = createApp({
    auth: { users, sites: m.sites, hasher, rateLimiter: createMemoryRateLimiter({ windowMs: 60_000, max: 100 }) },
  })
  return { app, users, sites: m.sites, hasher }
}

const post = (app: ReturnType<typeof buildApp>['app'], path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })

describe('auth utilisateurs (register/login/refresh/logout)', () => {
  it('premier compte = admin, suivants sur invitation ; login faux mot de passe = 401', async () => {
    const { app } = buildApp()
    const r1 = await post(app, '/api/v1/auth/register', { email: 'a@x.ch', displayName: 'A', password: 'supersecret1' })
    assert.equal(r1.status, 201)
    const admin = (await r1.json()) as { user: { roleSlug: string }; tokens: { accessToken: string } }
    assert.equal(admin.user.roleSlug, 'admin')

    const noInvite = await post(app, '/api/v1/auth/register', { email: 'b@x.ch', displayName: 'B', password: 'supersecret1' })
    assert.equal(noInvite.status, 403)

    // invitation admin -> register ok
    const inv = await post(app, '/api/v1/admin/invitations', { email: 'b@x.ch', roleSlug: 'editor' }, { authorization: 'Bearer ' + admin.tokens.accessToken })
    assert.equal(inv.status, 201)
    const { token } = (await inv.json()) as { token: string }
    const r2 = await post(app, '/api/v1/auth/register', { email: 'b@x.ch', displayName: 'B', password: 'supersecret1', invitationToken: token })
    assert.equal(r2.status, 201)
    assert.equal(((await r2.json()) as { user: { roleSlug: string } }).user.roleSlug, 'editor')

    const bad = await post(app, '/api/v1/auth/login', { email: 'a@x.ch', password: 'wrong-password' })
    assert.equal(bad.status, 401)
    const ok = await post(app, '/api/v1/auth/login', { email: 'a@x.ch', password: 'supersecret1' })
    assert.equal(ok.status, 200)
    const login = (await ok.json()) as { accessToken: string; refreshToken: string }
    assert.match(login.accessToken, /^rsk_acc_/)
    assert.match(login.refreshToken, /^rsk_ref_/)
    assert.ok((ok.headers.get('set-cookie') ?? '').includes('rsk_access='))
    assert.ok((ok.headers.get('set-cookie') ?? '').includes('HttpOnly'))
  })

  it('status public (inscription du 1er admin) + session tolérante sans cookie', async () => {
    const { app } = buildApp()

    const before = await app.request('/api/v1/auth/status')
    assert.equal(before.status, 200)
    assert.deepEqual(await before.json(), { hasUsers: false, registrationOpen: true, oidcConfigured: false })

    const anon = await app.request('/api/v1/auth/session')
    assert.equal(anon.status, 200)
    assert.deepEqual(await anon.json(), { authenticated: false, user: null })

    const created = await post(app, '/api/v1/auth/register', { email: 'first@x.ch', displayName: 'First', password: 'supersecret1' })
    assert.equal(created.status, 201)
    const { tokens } = (await created.json()) as { tokens: { accessToken: string } }

    const after = await app.request('/api/v1/auth/status')
    assert.deepEqual(await after.json(), { hasUsers: true, registrationOpen: false, oidcConfigured: false })

    const authed = await app.request('/api/v1/auth/session', { headers: { authorization: 'Bearer ' + tokens.accessToken } })
    assert.equal(authed.status, 200)
    const body = (await authed.json()) as { authenticated: boolean; user: { email: string } }
    assert.equal(body.authenticated, true)
    assert.equal(body.user.email, 'first@x.ch')
  })

  it('refresh rotatif : ancien refresh réutilisé = session révoquée (détection vol)', async () => {
    const { users, hasher } = buildApp()
    const user = await users.createUser({ email: 'c@x.ch', displayName: 'C', passwordHash: await hasher.hash('supersecret1'), roleSlug: 'editor' })
    const s1 = await createSession(users, user.id)
    const r1 = await refreshSession(users, s1.refreshToken)
    assert.ok(r1)
    assert.notEqual(r1!.accessToken, s1.accessToken)
    const reuse = await refreshSession(users, s1.refreshToken) // ancien refresh après rotation
    assert.equal(reuse, null)
  })

  it('logout révoque la session (me -> 401 ensuite)', async () => {
    const { app, users, hasher } = buildApp()
    await post(app, '/api/v1/auth/register', { email: 'd@x.ch', displayName: 'D', password: 'supersecret1' })
    const login = await post(app, '/api/v1/auth/login', { email: 'd@x.ch', password: 'supersecret1' })
    const { accessToken } = (await login.json()) as { accessToken: string }
    const me1 = await app.request('/api/v1/auth/me', { headers: { authorization: `Bearer ${accessToken}` } })
    assert.equal(me1.status, 200)
    const out = await post(app, '/api/v1/auth/logout', {}, { authorization: `Bearer ${accessToken}` })
    assert.equal(out.status, 200)
    const me2 = await app.request('/api/v1/auth/me', { headers: { authorization: `Bearer ${accessToken}` } })
    assert.equal(me2.status, 401)
    void users
    void hasher
  })
})

describe('RBAC ligne/champ', () => {
  it('field rules : masque en lecture, bloque en écriture (403 FIELD_FORBIDDEN)', () => {
    const rules = { deny: ['price', 'internal_notes'] }
    const doc = { id: 'd1', data: { title: 'T', price: 10, internal_notes: 'x' } }
    const masked = applyFieldRules(doc, rules)
    assert.deepEqual(masked.data, { title: 'T' })
    assertFieldsWritable(['title'], rules)
    assert.throws(() => assertFieldsWritable(['price'], rules), (e: unknown) => e instanceof ApiError && e.code === 'FIELD_FORBIDDEN')
    const allowRules = { allow: ['title'] }
    assert.deepEqual(applyFieldRules(doc, allowRules).data, { title: 'T' })
  })

  it('row rules : ownOnly filtre les documents des autres auteurs', () => {
    const rules = { ownOnly: true }
    assert.equal(rowAllowed({ authorId: 'u1', status: 'draft' }, rules, 'u1'), true)
    assert.equal(rowAllowed({ authorId: 'u2', status: 'draft' }, rules, 'u1'), false)
    const statusRules = { allowedStatuses: ['published'] }
    assert.equal(rowAllowed({ authorId: 'u2', status: 'published' }, statusRules, 'u1'), true)
    assert.equal(rowAllowed({ authorId: 'u2', status: 'draft' }, statusRules, 'u1'), false)
  })

  it('user authorizer : session valide + scopes du rôle ; membre de site attache rowRules/fieldRules', async () => {
    const { users, sites, hasher } = buildApp()
    await sites.create({ slug: 'demo', name: 'Démo' })
    const site = (await sites.findBySlug('demo'))!
    const user = await users.createUser({ email: 'e@x.ch', displayName: 'E', passwordHash: await hasher.hash('supersecret1'), roleSlug: 'editor' })
    await users.upsertMember({ userId: user.id, siteId: site.id, roleSlug: 'editor', rowRules: { ownOnly: true }, fieldRules: { deny: ['price'] } })
    const session = await createSession(users, user.id)

    const app = createApp({}) // contexte de requête factice via app.request
    const req = await app.request('/x', { headers: { authorization: `Bearer ${session.accessToken}`, 'x-site-slug': 'demo' } })
    void req
    const auth = createUserAuthorizer({ users, sites })
    // simule un Context minimal via app.request sur une route test
    const probe = createApp({})
    let actor: Awaited<ReturnType<typeof auth.authorize>> | null = null
    probe.get('/probe', async (c) => {
      actor = await auth.authorize(c, 'content:write')
      return c.json({ ok: true })
    })
    await probe.request('/probe', { headers: { authorization: `Bearer ${session.accessToken}`, 'x-site-slug': 'demo' } })
    assert.ok(actor)
    assert.equal(actor!.type, 'user')
    assert.deepEqual(actor!.rowRules, { ownOnly: true })
    assert.deepEqual(actor!.fieldRules, { deny: ['price'] })

    // scope non couvert par le rôle -> 403
    const probe2 = createApp({})
    probe2.get('/probe', async (c) => {
      try {
        await auth.authorize(c, 'blueprint:apply')
        return c.json({ ok: true })
      } catch (e) {
        return c.json({ code: (e as ApiError).code }, 403)
      }
    })
    const res2 = await probe2.request('/probe', { headers: { authorization: `Bearer ${session.accessToken}` } })
    assert.equal(res2.status, 403)
  })

  it('authorizer composite : token API d\u2019abord, session ensuite', async () => {
    const { users, hasher } = buildApp()
    const user = await users.createUser({ email: 'f@x.ch', displayName: 'F', passwordHash: await hasher.hash('supersecret1'), roleSlug: 'viewer' })
    const session = await createSession(users, user.id)
    void hasher
    const userAuth = createUserAuthorizer({ users })
    const composite = createCompositeAuthorizer([
      { authorize: async () => { throw new ApiError(401, 'UNAUTHORIZED', 'pas de token') } },
      userAuth,
    ])
    const probe = createApp({})
    probe.get('/p', async (c) => c.json(await composite.authorize(c, 'content:read')))
    const res = await probe.request('/p', { headers: { authorization: `Bearer ${session.accessToken}` } })
    assert.equal(res.status, 200)
    const res401 = await probe.request('/p', {})
    assert.equal(res401.status, 401)
  })
})

describe('OIDC (state signé + URL d\u2019autorisation)', () => {
  it('state HMAC vérifié/expiré/invalide + authorization URL conforme', () => {
    const now = 1_800_000_000_000
    const state = createOidcState('secret', 600, now)
    assert.ok(verifyOidcState(state, 'secret', now + 1000))
    assert.equal(verifyOidcState(state, 'secret', now + 700_000), false)
    assert.equal(verifyOidcState(state, 'autre', now), false)
    assert.equal(verifyOidcState('bidon', 'secret', now), false)
    const doc: OidcDiscovery = { authorization_endpoint: 'https://idp.example.com/authorize', token_endpoint: 'https://idp.example.com/token', userinfo_endpoint: 'https://idp.example.com/userinfo' }
    const url = buildAuthorizationUrl(doc, { issuer: 'https://idp.example.com', clientId: 'cid', clientSecret: 'cs', redirectUri: 'https://app/cb' }, state)
    const u = new URL(url)
    assert.equal(u.searchParams.get('client_id'), 'cid')
    assert.equal(u.searchParams.get('response_type'), 'code')
    assert.equal(u.searchParams.get('state'), state)
    assert.ok(u.searchParams.get('scope')?.includes('openid'))
  })

  it('login OIDC sans config = 501', async () => {
    const { app } = buildApp()
    const res = await app.request('/api/v1/auth/oidc/login')
    assert.equal(res.status, 501)
  })
})

describe('rate limiter auth', () => {
  it('bloque au-delà du max sur la fenêtre', async () => {
    const rl = createMemoryRateLimiter({ windowMs: 1000, max: 2 })
    assert.equal((await rl.check('ip')).allowed, true)
    assert.equal((await rl.check('ip')).allowed, true)
    const third = await rl.check('ip')
    assert.equal(third.allowed, false)
    assert.equal(third.remaining, 0)
    assert.equal(third.retryAfterSec >= 1, true)
    assert.equal((await rl.check('autre')).allowed, true)
  })
})

describe('hashToken / sessions (unitaire)', () => {
  it('hash sha256 stable + révocation par access token', async () => {
    const { users, hasher } = buildApp()
    const user = await users.createUser({ email: 'g@x.ch', displayName: 'G', passwordHash: await hasher.hash('supersecret1') })
    const s = await createSession(users, user.id)
    assert.equal(hashToken(s.accessToken).length, 64)
    await revokeByAccessToken(users, s.accessToken)
    const found = await users.findSessionByAccessHash(hashToken(s.accessToken))
    assert.ok(found?.revokedAt)
  })
})
