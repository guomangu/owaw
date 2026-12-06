import { CARD_SLOTS, MAX_VISUAL_CARD_DEPTH, type CardSlotBinding } from '../cards/card.types.js'
import type { Blueprint, BlueprintRequest } from './blueprint.schema.js'

export interface PlanContext {
  existingEntityUids: Set<string>
  existingCardUids: Set<string>
}

export interface BlueprintPlan {
  valid: boolean
  errors: string[]
  warnings: string[]
  steps: string[]
  counts: { entityTypes: number; cardTemplates: number; views: number; pages: number; seedDocuments: number }
}

function entityUidsOf(bp: Blueprint): Set<string> {
  return new Set(bp.entityTypes.map((e) => e.uid))
}

function validateTopology(bp: Blueprint, ctx: PlanContext, errors: string[], warnings: string[]): void {
  const uids = new Set([...entityUidsOf(bp), ...ctx.existingEntityUids])
  const fieldsOf = new Map(bp.entityTypes.map((e) => [e.uid, new Set(e.fields.map((f) => f.name))]))
  for (const et of bp.entityTypes) {
    for (const field of et.fields) {
      if (field.fieldType === 'relation' && field.relationConfig && !uids.has(field.relationConfig.targetEntityUid)) {
        errors.push(`${et.uid}.${field.name} : cible "${field.relationConfig.targetEntityUid}" inconnue.`)
      }
      // champ inverse auto-généré : visible pour la validation des cartes
      if (field.fieldType === 'relation' && field.relationConfig?.inverseField) {
        const target = fieldsOf.get(field.relationConfig.targetEntityUid)
        if (target) target.add(field.relationConfig.inverseField)
      }
    }
  }
  const cardUids = new Set([...bp.cardTemplates.map((c) => c.uid), ...ctx.existingCardUids])
  const cardEntity = new Map(bp.cardTemplates.map((c) => [c.uid, c.entityUid]))
  for (const card of bp.cardTemplates) {
    if (!uids.has(card.entityUid)) errors.push(`Carte ${card.uid} : entit\u00e9 ${card.entityUid} inconnue.`)
    const fields = fieldsOf.get(card.entityUid) ?? new Set<string>()
    for (const slot of CARD_SLOTS) {
      for (const b of (card.slots[slot] ?? []) as unknown as CardSlotBinding[]) {
        if (b.kind === 'field' && !fields.has(b.path) && !['id', 'slug', 'status', 'createdAt', 'updatedAt'].includes(b.path)) {
          errors.push(`Carte ${card.uid} : champ "${b.path}" inconnu sur ${card.entityUid}.`)
        }
        if (b.kind === 'nested_card') {
          if (!cardUids.has(b.cardTemplateUid)) errors.push(`Carte ${card.uid} : cardTemplateUid "${b.cardTemplateUid}" inconnu.`)
          else if (cardEntity.get(b.cardTemplateUid) && !fields.has(b.relationField)) {
            errors.push(`Carte ${card.uid} : relationField "${b.relationField}" inconnu sur ${card.entityUid}.`)
          }
        }
      }
    }
  }
  const chainDepth = (uid: string, seen: Set<string>): number => {
    if (seen.has(uid)) return 1
    const card = bp.cardTemplates.find((c) => c.uid === uid)
    if (!card) return 1
    const next = new Set(seen).add(uid)
    const nested = (card.slots.children ?? []).filter((b) => b.kind === 'nested_card') as unknown as Extract<CardSlotBinding, { kind: 'nested_card' }>[]
    return nested.length === 0 ? 1 : 1 + Math.max(...nested.map((n) => chainDepth(n.cardTemplateUid, next)))
  }
  for (const card of bp.cardTemplates) {
    const depth = chainDepth(card.uid, new Set())
    if (depth > MAX_VISUAL_CARD_DEPTH) warnings.push(`DEPTH_FALLBACK_TO_CHIP sur ${card.uid} (profondeur ${depth}).`)
  }
  const refs = new Set(bp.seedDocuments.filter((d) => d.ref).map((d) => `$${d.ref}`))
  for (const doc of bp.seedDocuments) {
    for (const [field, value] of Object.entries(doc.relations ?? {})) {
      for (const v of Array.isArray(value) ? value : [value]) {
        if (v.startsWith('$') && !refs.has(v)) errors.push(`seedDocument ${doc.ref ?? doc.entityUid} : $ref "${v}" inconnu dans ${field}.`)
      }
    }
    if (!uids.has(doc.entityUid)) errors.push(`seedDocument : entit\u00e9 "${doc.entityUid}" inconnue.`)
  }
}

/** Valide un blueprint (quotas Zod + topologie + $ref + warnings de profondeur). */
export function planBlueprint(req: BlueprintRequest, ctx: PlanContext): BlueprintPlan {
  const bp = req.blueprint
  const errors: string[] = []
  const warnings: string[] = []
  validateTopology(bp, ctx, errors, warnings)
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    steps: ['sites', 'entityTypes', 'fields', 'relationFields', 'cardTemplates', 'views', 'pages', 'seedDocuments'],
    counts: {
      entityTypes: bp.entityTypes.length,
      cardTemplates: bp.cardTemplates.length,
      views: bp.views.length,
      pages: bp.pages.length,
      seedDocuments: bp.seedDocuments.length,
    },
  }
}
