import { ApiError } from '../../lib/errors.js'
import type { ActorContext } from '../auth/authorizer.js'
import type { AuditStore } from '../auth/audit-service.js'
import type { TagCache } from '../cache/tag-cache.js'
import type { SnapshotStore } from './snapshot-store.js'
import { snapshotNotFound } from './snapshot-store.js'
import { exportSite, type ExportDeps } from './blueprint-export.js'
import { applySchemaSteps, type StepDeps } from './blueprint-steps.js'
import { applyPresentationSteps } from './blueprint-steps-presentation.js'
import type { Blueprint } from './blueprint.schema.js'

export interface SnapshotServiceDeps extends StepDeps, ExportDeps {
  snapshots: SnapshotStore
  audit: AuditStore
  tagCache?: TagCache
}

/** Exporte un site au format Blueprint (Config-as-Code r\u00e9-importable). */
export async function exportBlueprint(deps: SnapshotServiceDeps, siteId: string, includeDocuments = false): Promise<Blueprint> {
  const bp = await exportSite(deps, siteId)
  void includeDocuments
  return bp
}

/** Rollback : snapshot pre_rollback de l'\u00e9tat courant, puis restauration structurelle. */
export async function rollbackSnapshot(
  deps: SnapshotServiceDeps,
  snapshotId: string,
  actor: ActorContext
): Promise<{ restored: boolean; siteId: string; preRollbackSnapshotId: string }> {
  const snap = await deps.snapshots.findById(snapshotId)
  if (!snap) snapshotNotFound(snapshotId)
  const blueprint = snap.payload.blueprint as Blueprint | undefined
  if (!blueprint) throw new ApiError(400, 'SNAPSHOT_NOT_RESTORABLE', 'Ce snapshot ne contient pas de blueprint restaurable.')
  const pre = await deps.snapshots.create({
    siteId: snap.siteId,
    label: 'pre_rollback',
    source: 'pre_rollback',
    actorId: actor.id,
    payload: { blueprint: await exportSite(deps, snap.siteId) },
  })
  const summary = { created: 0, updated: 0 }
  await applySchemaSteps(deps, blueprint, snap.siteId, summary)
  await deps.registry.invalidate(snap.siteId)
  await applyPresentationSteps(deps, blueprint, snap.siteId, summary)
  await deps.audit.log({
    siteId: snap.siteId,
    actorType: actor.type,
    actorId: actor.id,
    action: 'snapshot.rollback',
    resourceType: 'snapshot',
    resourceId: snapshotId,
    diffSummary: { summary },
  })
  await deps.tagCache?.invalidateTags([`site:${snap.siteId}`])
  return { restored: true, siteId: snap.siteId, preRollbackSnapshotId: pre.id }
}
