import { describe, expect, it } from 'vitest'
import { SITE_TEMPLATES } from '../src/cms/studio/site-templates'

describe('site-templates (menu + divs principales)', () => {
  it('chaque template définit un menu (navigation) et des pages avec blocs', () => {
    for (const tpl of SITE_TEMPLATES) {
      expect(tpl.navigation.length).toBeGreaterThan(0)
      for (const item of tpl.navigation) {
        expect(item.label).toBeTruthy()
        expect(item.path.startsWith('/')).toBe(true)
      }
      for (const page of tpl.pages) {
        expect(Array.isArray(page.blocks)).toBe(true)
        expect(page.blocks!.length).toBeGreaterThan(0)
      }
    }
  })

  it('les blocs "view" référencent une vue créée par le template (view-<entityUid>)', () => {
    for (const tpl of SITE_TEMPLATES) {
      const viewUids = new Set(tpl.entities.map((e) => `view-${e.uid}`))
      for (const page of tpl.pages) {
        for (const block of page.blocks ?? []) {
          if (block.type === 'view') expect(viewUids.has(block.viewUid ?? '')).toBe(true)
        }
      }
    }
  })

  it('uses backend-safe entity field names', () => {
    for (const tpl of SITE_TEMPLATES) for (const entity of tpl.entities) for (const field of entity.fields) expect(field.name).toMatch(/^[a-z][a-z0-9-]{0,62}$/);
  });

  it('chaque template a une page d\'accueil à la racine /', () => {
    for (const tpl of SITE_TEMPLATES) {
      expect(tpl.pages.some((p) => p.path === '/')).toBe(true)
    }
  })
})
