import { join } from 'node:path'
import { readJsonFile } from '../fs-util.mjs'
import { diffBlueprints } from '../diff.mjs'
import { BLUEPRINT_FILE } from './init.mjs'

async function loadLocal(cwd) {
  const local = await readJsonFile(join(cwd, BLUEPRINT_FILE))
  if (!local) throw new Error(`${BLUEPRINT_FILE} introuvable — lancez \`realstack init\` d'abord.`)
  return local
}

function requireSiteSlug(config) {
  if (!config.siteSlug) throw new Error('siteSlug manquant : définissez REALSTACK_SITE_SLUG ou realstack.config.json.')
  return config.siteSlug
}

/** `realstack blueprint diff` : diff local vs export distant (GET /api/v1/ai/export/:site). */
export async function blueprintDiffCommand({ cwd = process.cwd(), client, config }) {
  const local = await loadLocal(cwd)
  const remote = await client.get(`/api/v1/ai/export/${requireSiteSlug(config)}`)
  return diffBlueprints(local, remote)
}

/** `realstack blueprint plan` : diff + récapitulatif prêt à appliquer. */
export async function blueprintPlanCommand(opts) {
  const diff = await blueprintDiffCommand(opts)
  return { ...diff, applyCommand: 'realstack blueprint apply', dryRunCommand: 'realstack blueprint apply --dry-run' }
}

/** `realstack blueprint apply [--dry-run]` : POST /api/v1/ai/blueprint (upsert idempotent). */
export async function blueprintApplyCommand({ cwd = process.cwd(), client, config, dryRun = false }) {
  const local = await loadLocal(cwd)
  return client.post('/api/v1/ai/blueprint', {
    blueprint: local,
    strategy: 'upsert',
    dryRun,
    idempotencyKey: `cli-${Date.now()}`,
  })
}
