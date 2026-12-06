import { describe, expect, it } from 'vitest'
import { clampFocal, focalFromTap } from '../src/cms/studio/focal-math'
import { formToRules, ROLE_SLUGS, rulesToForm } from '../src/cms/studio/member-rules'
import { rowsToFilters, rowsToViewConfig, sortToString, viewConfigToState, type FilterRow } from '../src/cms/studio/view-query-builder'
import { STATUS_LABELS, transitionsFrom } from '../src/cms/studio/workflow'

describe('focal-math (point focal DAM)', () => {
  it('clampFocal borne à [0,1] avec 3 décimales', () => {
    expect(clampFocal(-0.2)).toBe(0)
    expect(clampFocal(1.9)).toBe(1)
    expect(clampFocal(0.12345)).toBe(0.123)
  })

  it('focalFromTap normalise un tap et gère les dimensions nulles', () => {
    expect(focalFromTap(50, 100, 200, 200)).toEqual({ focalX: 0.25, focalY: 0.5 })
    expect(focalFromTap(999, -5, 200, 200)).toEqual({ focalX: 1, focalY: 0 })
    expect(focalFromTap(10, 10, 0, 0)).toEqual({ focalX: 0.5, focalY: 0.5 })
  })
})

describe('member-rules (RBAC row/field-level)', () => {
  it('aller-retour form <-> règles JSON', () => {
    const form = { roleSlug: 'editor', ownOnly: true, allowedStatuses: 'draft, review', allow: 'titre, prix', deny: 'internal_notes' }
    const rules = formToRules(form)
    expect(rules.rowRules).toEqual({ ownOnly: true, allowedStatuses: ['draft', 'review'] })
    expect(rules.fieldRules).toEqual({ allow: ['titre', 'prix'], deny: ['internal_notes'] })
    expect(rulesToForm(rules.roleSlug, rules.rowRules, rules.fieldRules)).toEqual(form)
  })

  it('listes vides -> règles absentes (pas de clé vide)', () => {
    const rules = formToRules({ roleSlug: 'viewer', ownOnly: false, allowedStatuses: '', allow: '', deny: '' })
    expect(rules.rowRules).toEqual({})
    expect(rules.fieldRules).toEqual({})
    expect(ROLE_SLUGS).toContain('reviewer')
  })
})

describe('view-query-builder', () => {
  it('rowsToFilters : AST backend, coercion des valeurs, champs vides ignorés', () => {
    const rows: FilterRow[] = [
      { field: 'prix', op: '$gte', value: '10' },
      { field: 'publie', op: '$eq', value: 'true' },
      { field: ' ', op: '$eq', value: 'x' },
    ]
    expect(rowsToFilters(rows)).toEqual({ prix: { $gte: 10 }, publie: { $eq: true } })
  })

  it('rowsToViewConfig borne la limite à [1, 200] et sort en syntaxe canonique champ:dir', () => {
    const cfg = rowsToViewConfig('article', [], sortToString('createdAt', 'décroissant'), 99999) as { limit: number; sort: string; entityUid: string }
    expect(cfg.limit).toBe(200)
    expect(cfg.sort).toBe('createdAt:desc')
    expect(cfg.entityUid).toBe('article')
    expect(sortToString('age', 'croissant')).toBe('age:asc')
  })

  it('viewConfigToState : round-trip édition d\u2019une vue enregistrée', () => {
    const rows: FilterRow[] = [
      { field: 'prix', op: '$gte', value: '10' },
      { field: 'publie', op: '$eq', value: 'true' },
    ]
    const cfg = rowsToViewConfig('article', rows, sortToString('createdAt', 'décroissant'), 50)
    const state = viewConfigToState(cfg)
    expect(state.sort).toBe('createdAt')
    expect(state.sortDir).toBe('décroissant')
    expect(state.limit).toBe(50)
    expect(state.rows).toHaveLength(2)
    expect(state.rows[0]).toEqual({ field: 'prix', op: '$gte', value: '10' })
    expect(state.rows[1]).toEqual({ field: 'publie', op: '$eq', value: 'true' })
    // round-trip complet : l'état rechargé redonne la même config
    expect(rowsToViewConfig('article', state.rows, sortToString(state.sort, state.sortDir), state.limit)).toEqual(cfg)
    // format historique '-champ' relu comme décroissant
    expect(viewConfigToState({ sort: '-age' })).toMatchObject({ sort: 'age', sortDir: 'décroissant' })
    // config vide -> état par défaut (1 ligne vide, limite 20)
    expect(viewConfigToState(null).rows).toEqual([{ field: '', op: '$eq', value: '' }])
    expect(viewConfigToState({}).limit).toBe(20)
  })
})

describe('workflow-bar (miroir backend)', () => {
  it('transitions autorisées depuis chaque statut', () => {
    expect(transitionsFrom('draft')).toContain('in_review')
    expect(transitionsFrom('in_review')).toEqual(['draft', 'approved', 'published', 'archived'])
    expect(transitionsFrom('published')).not.toContain('in_review')
    expect(transitionsFrom('inconnu')).toEqual([])
    expect(STATUS_LABELS.published).toBe('Publié')
  })
})
