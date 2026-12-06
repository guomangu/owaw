import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createApp } from '../../../../backend/src/app.js'
import { legacyHarvesterPlugin } from '../../../../backend/src/plugins/legacy-harvester/index.js'
import type { LocationsFilter } from '../../../../backend/src/plugins/legacy-harvester/locations-repo.js'

/** App cœur + plugin legacy monté avec des dépendances factices (pas de DB/Redis). */
function appWithLegacyPlugin() {
  let capturedLimit = 0
  const plugin = legacyHarvesterPlugin(
    {},
    {
      locations: {
        queryLocations: async (filter: LocationsFilter) => {
          capturedLimit = filter.limit
          return { items: [], total: 0 }
        },
        findLocationWithFreshness: async () => null,
      },
      harvest: {
        enqueue: async (adapter: string, payload: { externalId: string }) => ({
          queue: `harvest-${adapter}`,
          jobId: `job-${payload.externalId}`,
        }),
      },
    }
  )
  return { app: createApp({ plugins: [plugin] }), getCapturedLimit: () => capturedLimit, plugin }
}

describe('plugin legacy-harvester (ENABLED_PLUGINS=legacy-harvester)', () => {
  it('expose name/version et monte /api/locations avec clamp limit <= 200', async () => {
    const { app, getCapturedLimit, plugin } = appWithLegacyPlugin()
    assert.equal(plugin.name, 'legacy-harvester')
    assert.equal(plugin.version, '1.0.0')

    const res = await app.request('/api/locations?limit=999&q=gare')
    assert.equal(res.status, 200)
    assert.equal(getCapturedLimit(), 200)

    const badGeo = await app.request('/api/locations?lat=48.85')
    assert.equal(badGeo.status, 400)

    const missing = await app.request('/api/locations/osm/123')
    assert.equal(missing.status, 404)

    const root = (await (await app.request('/')).json()) as { locations?: string }
    assert.equal(root.locations, '/api/locations')
  })

  it('valide POST /api/harvest/:adapter et renvoie 202 Accepted', async () => {
    const { app } = appWithLegacyPlugin()
    const badAdapter = await app.request('/api/harvest/Bad:Adapter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ externalId: '1' }),
    })
    assert.equal(badAdapter.status, 400)

    const ok = await app.request('/api/harvest/example', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ externalId: 'place-42' }),
    })
    assert.equal(ok.status, 202)
    const body = (await ok.json()) as { status: string; queue: string; jobId: string }
    assert.equal(body.status, 'accepted')
    assert.equal(body.queue, 'harvest-example')
    assert.equal(body.jobId, 'job-place-42')
  })
})
