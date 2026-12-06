import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { diffBlueprints } from '../src/diff.mjs'
import { createApiClient, resolveConfig } from '../src/http.mjs'
import { initCommand, BLUEPRINT_FILE, CONFIG_FILE } from '../src/commands/init.mjs'
import { blueprintApplyCommand, blueprintDiffCommand } from '../src/commands/blueprint.mjs'
import { sdkGenerateCommand } from '../src/commands/sdk.mjs'
import { mcpConfigureCommand, MCP_FILE } from '../src/commands/mcp.mjs'
import { readJsonFile } from '../src/fs-util.mjs'

async function tmp() {
  return mkdtemp(join(tmpdir(), 'realstack-cli-'))
}

describe('diffBlueprints (CLI)', () => {
  it('create/update/delete/unchanged + warnings destructifs', () => {
    const remote = { entityTypes: [{ uid: 'a', v: 1 }, { uid: 'b', v: 2 }], pages: [{ slug: 'home' }] }
    const local = { entityTypes: [{ uid: 'a', v: 9 }, { uid: 'c', v: 3 }], pages: [{ slug: 'home' }] }
    const diff = diffBlueprints(local, remote)
    assert.equal(diff.summary.update, 1)
    assert.equal(diff.summary.create, 1)
    assert.equal(diff.summary.delete, 1)
    assert.equal(diff.summary.unchanged, 1)
    assert.equal(diff.warnings.length, 1)
    assert.ok(diff.entries.find((e) => e.uid === 'b' && e.destructive))
  })
})

describe('http client', () => {
  it('GET ok + erreur HTTP avec status', async () => {
    const ok = createApiClient({ baseUrl: 'http://x', token: 't', fetchImpl: async (url, init) => {
      assert.equal(url, 'http://x/api/v1/ping')
      assert.equal(init.headers.authorization, 'Bearer t')
      return new Response(JSON.stringify({ pong: true }), { status: 200 })
    } })
    assert.deepEqual(await ok.get('/api/v1/ping'), { pong: true })
    const ko = createApiClient({ baseUrl: 'http://x', fetchImpl: async () => new Response(JSON.stringify({ message: 'nope' }), { status: 403 }) })
    await assert.rejects(ko.get('/api/v1/secret'), (err) => err.status === 403 && /nope/.test(err.message))
  })

  it('resolveConfig : env > fichier > défaut', async () => {
    const cwd = await tmp()
    const def = await resolveConfig({ cwd, env: {} })
    assert.equal(def.baseUrl, 'http://localhost:3000')
    const withEnv = await resolveConfig({ cwd, env: { REALSTACK_API_URL: 'https://api.example.com/', REALSTACK_SITE_SLUG: 'demo' } })
    assert.equal(withEnv.baseUrl, 'https://api.example.com')
    assert.equal(withEnv.siteSlug, 'demo')
    await rm(cwd, { recursive: true, force: true })
  })
})

describe('init', () => {
  it('scaffold blueprint + config, refuse d’écraser sans --force', async () => {
    const cwd = await tmp()
    const r = await initCommand({ cwd })
    assert.equal(r.created, true)
    const bp = await readJsonFile(join(cwd, BLUEPRINT_FILE))
    assert.equal(bp.site.slug, 'mon-site')
    assert.equal(bp.entityTypes[0].uid, 'article')
    assert.ok(await readJsonFile(join(cwd, CONFIG_FILE)))
    await assert.rejects(initCommand({ cwd }), /existe déjà/)
    await initCommand({ cwd, force: true })
    await rm(cwd, { recursive: true, force: true })
  })
})

describe('blueprint diff/apply', () => {
  it('diff local vs export distant via client injecté', async () => {
    const cwd = await tmp()
    await initCommand({ cwd })
    const remote = { site: { slug: 'mon-site' }, entityTypes: [{ uid: 'autre', displayName: 'Autre', singularName: 'autre', pluralName: 'autres', fields: [] }], components: [], cardTemplates: [], views: [], pages: [] }
    const client = { get: async (path) => { assert.equal(path, '/api/v1/ai/export/mon-site'); return remote } }
    const config = { siteSlug: 'mon-site' }
    const diff = await blueprintDiffCommand({ cwd, client, config })
    assert.equal(diff.summary.create, 2, 'article + page accueil local = create')
    assert.equal(diff.summary.delete, 1, 'autre distant = delete destructif')
    await rm(cwd, { recursive: true, force: true })
  })

  it('apply envoie le blueprint local en dryRun si demandé', async () => {
    const cwd = await tmp()
    await initCommand({ cwd })
    let posted = null
    const client = { post: async (path, body) => { posted = { path, body }; return { applied: false } } }
    await blueprintApplyCommand({ cwd, client, config: {}, dryRun: true })
    assert.equal(posted.path, '/api/v1/ai/blueprint')
    assert.equal(posted.body.dryRun, true)
    assert.equal(posted.body.strategy, 'upsert')
    assert.equal(posted.body.blueprint.site.slug, 'mon-site')
    assert.match(posted.body.idempotencyKey, /^cli-/)
    await rm(cwd, { recursive: true, force: true })
  })
})

describe('sdk generate + mcp configure', () => {
  it('sdk generate écrit openapi.json + client.mjs + README', async () => {
    const cwd = await tmp()
    const client = { get: async (path) => { assert.equal(path, '/api/v1/openapi.json'); return { openapi: '3.1.0', paths: { '/a': {}, '/b': {} } } } }
    const r = await sdkGenerateCommand({ cwd, client, outDir: 'gen' })
    assert.equal(r.paths, 2)
    const spec = await readJsonFile(join(cwd, 'gen', 'openapi.json'))
    assert.equal(spec.openapi, '3.1.0')
    const clientSrc = await readFile(join(cwd, 'gen', 'client.mjs'), 'utf8')
    assert.match(clientSrc, /createClient/)
    await rm(cwd, { recursive: true, force: true })
  })

  it('mcp configure écrit .mcp.json avec l’URL /api/v1/mcp', async () => {
    const cwd = await tmp()
    const r = await mcpConfigureCommand({ cwd, baseUrl: 'https://api.example.com/' })
    assert.equal(r.url, 'https://api.example.com/api/v1/mcp')
    const written = await readJsonFile(join(cwd, MCP_FILE))
    assert.equal(written.mcpServers.realstack.url, 'https://api.example.com/api/v1/mcp')
    await rm(cwd, { recursive: true, force: true })
  })
})
