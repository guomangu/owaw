import type { EntityTypeDef } from '../registry/registry.types.js'
import { SYSTEM_FIELDS } from '../registry/registry.types.js'
import { CARD_SLOTS, MAX_VISUAL_CARD_DEPTH, type CardSlotBinding, type CardTemplate } from './card.types.js'

export interface CardValidationContext {
  entityByUid: Map<string, EntityTypeDef>
  cardByUid: Map<string, CardTemplate>
}

export interface CardValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
}

function validateBinding(binding: CardSlotBinding, entity: EntityTypeDef, ctx: CardValidationContext, errors: string[]): void {
  if (binding.kind === 'field') {
    if (!SYSTEM_FIELDS.includes(binding.path as never) && !entity.fields.some((f) => f.name === binding.path)) {
      errors.push(`Champ inconnu "${binding.path}" sur ${entity.uid}.`)
    }
    return
  }
  if (binding.kind === 'computed') return
  if (binding.kind === 'action') return
  const rel = entity.fields.find((f) => f.name === binding.relationField)
  if (!rel || rel.fieldType !== 'relation' || !rel.relationConfig) {
    errors.push(`relationField "${binding.relationField}" invalide sur ${entity.uid}.`)
    return
  }
  const targetCard = ctx.cardByUid.get(binding.cardTemplateUid)
  if (!targetCard) {
    errors.push(`cardTemplateUid "${binding.cardTemplateUid}" introuvable.`)
    return
  }
  if (targetCard.entityUid !== rel.relationConfig.targetEntityUid) {
    errors.push(`La carte "${binding.cardTemplateUid}" cible ${targetCard.entityUid}, pas ${rel.relationConfig.targetEntityUid}.`)
  }
}

function maxChainDepth(cardUid: string, ctx: CardValidationContext, seen = new Set<string>()): number {
  if (seen.has(cardUid)) return 1
  const card = ctx.cardByUid.get(cardUid)
  if (!card) return 1
  const nested = (card.slots.children ?? []).filter((b) => b.kind === 'nested_card') as Extract<CardSlotBinding, { kind: 'nested_card' }>[]
  if (nested.length === 0) return 1
  const next = new Set(seen)
  next.add(cardUid)
  return 1 + Math.max(...nested.map((b) => maxChainDepth(b.cardTemplateUid, ctx, next)))
}

/** Valide un CardTemplate contre le registre (bindings, relations, profondeur, cycles). */
export function validateCardTemplate(template: CardTemplate, ctx: CardValidationContext): CardValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const entity = ctx.entityByUid.get(template.entityUid)
  if (!entity) errors.push(`Entit\u00e9 "${template.entityUid}" introuvable.`)
  for (const slot of CARD_SLOTS) {
    for (const binding of template.slots[slot] ?? []) {
      validateBinding(binding, entity ?? ({ uid: template.entityUid, fields: [] } as unknown as EntityTypeDef), ctx, errors)
    }
  }
  const depth = maxChainDepth(template.uid, ctx)
  if (depth > MAX_VISUAL_CARD_DEPTH) {
    warnings.push(`DEPTH_FALLBACK_TO_CHIP: profondeur ${depth} > ${MAX_VISUAL_CARD_DEPTH}, repli en puces au-del\u00e0.`)
  }
  return { valid: errors.length === 0, errors, warnings }
}
