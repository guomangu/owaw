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
