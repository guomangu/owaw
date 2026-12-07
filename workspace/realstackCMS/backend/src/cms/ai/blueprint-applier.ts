import { ApiError } from '../../lib/errors.js'
import type { ActorContext } from '../auth/authorizer.js'
import type { AuditStore } from '../auth/audit-service.js'
import type { TagCache } from '../cache/tag-cache.js'
import type { SnapshotStore } from './snapshot-store.js'
import { exportSite, type ExportDeps } from './blueprint-export.js'
import { planBlueprint, type BlueprintPlan } from './blueprint-planner.js'
import { applySchemaSteps, type StepDeps, type StepSummary } from './blueprint-steps.js'
import { applyPresentationSteps, applySeedDocuments } from './blueprint-steps-presentation.js'
import type { BlueprintRequest } from './blueprint.schema.js'
import type { DomainStore } from '../domains/domain-store.js'
import type { EventBus } from '../events/event-bus.js'
import { applyBlueprintDomains } from '../domains/blueprint-domains.js'
import { applyBlueprintComponents } from './blueprint-components.js'
import { applyCanvasBlueprint } from './blueprint-canvas.js'
import type { FormInput } from '../plugins/builtin/forms/forms-types.js'
export interface ApplierDeps extends StepDeps, ExportDeps {
  snapshots: SnapshotStore
  audit: AuditStore
  tagCache?: TagCache
  domains?: DomainStore
  events?: EventBus
}
export interface BlueprintResult {
  applied: boolean
  replayed?: boolean
  siteSlug: string
  snapshotId?: string
  previewPath: string
  summary: StepSummary
  warnings: string[]
  plan?: BlueprintPlan
}
/** Applique un blueprint en pipeline ordonn\u00e9 (A-H), idempotent, avec snapshot + audit. */
export async function applyBlueprint(deps: ApplierDeps, req: BlueprintRequest, actor: ActorContext): Promise<BlueprintResult> {
  const bp = req.blueprint
  if (req.idempotencyKey) {
    const existing = await deps.snapshots.findByIdempotencyKey(req.idempotencyKey)
    const memo = existing?.payload?.result as BlueprintResult | undefined
    if (memo) return { ...memo, replayed: true }
  }
  const existingSite = await deps.sites.findBySlug(bp.site.slug)
  const plan = planBlueprint(req, {
    existingEntityUids: existingSite ? new Set((await deps.entities.listBySite(existingSite.id)).map((e) => e.uid)) : new Set(),
    existingCardUids: existingSite ? new Set((await deps.cards.listBySite(existingSite.id)).map((c) => c.uid)) : new Set(),
  })
  if (!plan.valid) throw new ApiError(400, 'BLUEPRINT_INVALID', 'Blueprint invalide.', { errors: plan.errors })
  if (req.dryRun) {
    return { applied: false, siteSlug: bp.site.slug, previewPath: `/s/${bp.site.slug}`, summary: { created: 0, updated: 0 }, warnings: plan.warnings, plan }
  }
  let siteId = existingSite?.id ?? ''
  let snapshotId: string | undefined
  if (existingSite) {
    const exported = await exportSite(deps, existingSite.id)
    const snap = await deps.snapshots.create({
      siteId: existingSite.id,
      label: `pre-blueprint ${bp.site.slug}`,
      source: 'ai_blueprint',
      actorId: actor.id,
      idempotencyKey: req.idempotencyKey ?? null,
      payload: { blueprint: exported, result: null },
    })
    snapshotId = snap.id
  }
  const site = existingSite ?? (await deps.sites.create(bp.site))
  if (existingSite) await deps.sites.update(site.id, { themeTokens: bp.site.themeTokens, siteVariables: bp.site.siteVariables ?? {} })
  siteId = site.id
  await applyBlueprintDomains(deps, site.id, bp)
  const summary: StepSummary = { created: 0, updated: 0 }
  await applySchemaSteps(deps, bp, siteId, summary)
  for (const form of bp.forms ?? []) await deps.forms?.upsertForm({ ...form, siteId } as FormInput)
  await applyCanvasBlueprint(deps, bp, siteId)
  const compSummary = await applyBlueprintComponents(deps, siteId, bp.components ?? [])
  await deps.registry.invalidate(siteId)
  await applyPresentationSteps(deps, bp, siteId, summary)
  await applySeedDocuments(deps, bp, siteId, summary)
  await deps.audit.log({
    siteId,
    actorType: actor.type,
    actorId: actor.id,
    action: 'blueprint.apply',
    resourceType: 'site',
    resourceId: siteId,
    diffSummary: { ...plan.counts, warnings: plan.warnings },
  })
  await deps.events?.emit({ type: 'blueprint.applied', siteId, payload: { summary, warnings: plan.warnings } })
  await deps.tagCache?.invalidateTags([`site:${siteId}`])
  const result: BlueprintResult = {
    applied: true,
    siteSlug: site.slug,
    snapshotId,
    previewPath: `/s/${site.slug}`,
    summary,
    warnings: plan.warnings,
  }
  if (snapshotId) await deps.snapshots.updatePayload(snapshotId, { blueprint: await exportSite(deps, siteId), result })
  else if (req.idempotencyKey) {
    const snap = await deps.snapshots.create({ siteId, label: `blueprint ${site.slug}`, source: 'ai_blueprint', actorId: actor.id, idempotencyKey: req.idempotencyKey, payload: { blueprint: bp, result } })
    result.snapshotId = snap.id
  } return result }
