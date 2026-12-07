import { describe, expect, it } from 'vitest'
import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const appDir = join(dirname(fileURLToPath(import.meta.url)), '../src/app')

function walk(dir: string): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}

describe('structure des routes publiques /s/:siteSlug/*', () => {
  it('pas de catch-all optionnel [[...path]] (non matché par le linking expo-router → Unmatched Route)', () => {
    const offenders = walk(appDir).filter((f) => f.includes('[[...'))
    expect(offenders).toEqual([])
  })

  it('les routes /s/:siteSlug existent : index.tsx (racine) + [...path].tsx (profond)', () => {
    const sDir = join(appDir, 's', '[siteSlug]')
    expect(existsSync(join(sDir, 'index.tsx'))).toBe(true)
    expect(existsSync(join(sDir, '[...path].tsx'))).toBe(true)
  })
})

describe('Studio API mapper and visual flows routes', () => {
  it('registers both interactive screens under the site-scoped Studio layout', () => {
    const studioDir = join(appDir, 'studio', '[siteSlug]')
    expect(existsSync(join(studioDir, 'api-mapper.tsx'))).toBe(true)
    expect(existsSync(join(studioDir, 'flows.tsx'))).toBe(true)
    const layout = readFileSync(join(studioDir, '_layout.tsx'), 'utf8')
    expect(layout).toContain('name="api-mapper"')
    expect(layout).toContain('name="flows"')
    expect(readFileSync(join(studioDir, 'api-mapper.tsx'), 'utf8')).toContain('Dry run preview')
    expect(readFileSync(join(studioDir, 'flows.tsx'), 'utf8')).toContain('Run history')
  })
})
