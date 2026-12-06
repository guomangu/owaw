import { describe, expect, it } from 'vitest'
import { readdirSync, statSync, existsSync } from 'node:fs'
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
