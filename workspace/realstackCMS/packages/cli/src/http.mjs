import { readJsonFile } from './fs-util.mjs'

/** Config CLI : env REALSTACK_API_URL / REALSTACK_API_TOKEN / REALSTACK_SITE_SLUG, surchargée par realstack.config.json. */
export async function resolveConfig({ cwd = process.cwd(), env = process.env } = {}) {
  const file = (await readJsonFile(`${cwd}/realstack.config.json`)) ?? {}
  return {
    baseUrl: (env.REALSTACK_API_URL ?? file.baseUrl ?? 'http://localhost:3000').replace(/\/$/, ''),
    token: env.REALSTACK_API_TOKEN ?? file.token ?? null,
    siteSlug: env.REALSTACK_SITE_SLUG ?? file.siteSlug ?? null,
  }
}

/** Client HTTP minimal injectable (fetchImpl) pour les tests. */
export function createApiClient({ baseUrl, token, fetchImpl = globalThis.fetch }) {
  async function call(method, path, body, responseType = 'json') {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} ${method} ${path} : ${data?.message ?? text ?? 'erreur'}`)
      err.status = res.status
      err.data = data
      throw err
    }
    return responseType === 'text' ? text : data
  }
  return { get: (path) => call('GET', path), getText: (path) => call('GET', path, undefined, 'text'), post: (path, body) => call('POST', path, body ?? {}), patch: (path, body) => call('PATCH', path, body ?? {}) }
}
