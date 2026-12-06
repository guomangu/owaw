import { join } from 'node:path'
import { writeJsonFile, writeTextFile } from '../fs-util.mjs'

const CLIENT_TEMPLATE = `// Client généré par \`realstack sdk generate\` — ne pas éditer à la main.
export function createClient({ baseUrl, token }) {
  return {
    async call(method, path, body) {
      const res = await fetch(baseUrl.replace(/\\/$/, '') + path, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + path)
      return res.json()
    },
    get: (path) => this.call('GET', path),
    post: (path, body) => this.call('POST', path, body ?? {}),
  }
}
`

const README_TEMPLATE = `# SDK généré

- Spécification OpenAPI : \`openapi.json\` (GET /api/v1/openapi.json)
- Client minimal : \`client.mjs\` — \`import { createClient } from './client.mjs'\`

Régénérer : \`realstack sdk generate\`
`

/** `realstack sdk generate [--out dir]` : télécharge /api/v1/openapi.json + client minimal. */
export async function sdkGenerateCommand({ cwd = process.cwd(), client, outDir = 'generated' }) {
  const spec = await client.get('/api/v1/openapi.json')
  const dir = join(cwd, outDir)
  await writeJsonFile(join(dir, 'openapi.json'), spec)
  await writeTextFile(join(dir, 'client.mjs'), CLIENT_TEMPLATE)
  await writeTextFile(join(dir, 'README.md'), README_TEMPLATE)
  return { outDir: dir, paths: spec?.paths ? Object.keys(spec.paths).length : 0 }
}
