#!/usr/bin/env node
import { resolveConfig, createApiClient } from '../src/http.mjs'
import { initCommand } from '../src/commands/init.mjs'
import { blueprintApplyCommand, blueprintDiffCommand, blueprintPlanCommand } from '../src/commands/blueprint.mjs'
import { sdkGenerateCommand } from '../src/commands/sdk.mjs'
import { mcpConfigureCommand } from '../src/commands/mcp.mjs'
import { auditCommand } from '../src/commands/audit.mjs'
import { typesGenerateCommand } from '../src/commands/types.mjs'
import { exportCommand, importCommand, parseTransferArgs, transferCommand } from '../src/commands/transfer.mjs'
import { recipeApplyCommand, recipeCheckCommand, recipeListCommand } from '../src/commands/recipes.mjs'
import { canvasValidateCommand } from '../src/commands/canvas.mjs'
import { USAGE } from '../src/usage.mjs'

function argValue(args, flag) {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}

async function main() {
  const [cmd, sub, ...rest] = process.argv.slice(2)
  const args = rest
  const cwd = process.cwd()
  const config = await resolveConfig({ cwd })
  const client = createApiClient(config)
  if (['export', 'import', 'transfer'].includes(cmd)) {
    const options = parseTransferArgs([cmd, sub, ...rest].filter(Boolean))
    const result = cmd === 'export' ? await exportCommand({ client, ...options }) : cmd === 'import' ? await importCommand({ client, ...options }) : await transferCommand({ client, ...options })
    console.log(JSON.stringify(result, null, 2))
    return
  }
  if (cmd === 'types:generate') {
    const result = await typesGenerateCommand({ client, site: argValue(args, '--site') ?? config.siteSlug, out: argValue(args, '--out') })
    console.log(`✔ ${result.out}`)
    return
  }
  if (cmd === 'audit') {
    const result = await auditCommand({ client, site: argValue(args, '--site') ?? config.siteSlug, limit: argValue(args, '--limit'), action: argValue(args, '--action'), format: argValue(args, '--format') })
    console.log(result)
    return
  }
  if (cmd === 'init') {
    const r = await initCommand({ cwd, force: args.includes('--force') })
    console.log(`✔ ${r.blueprintPath}\n✔ ${r.configPath}`)
    return
  }
  if (cmd === 'recipe') {
    const result = sub === 'list' ? await recipeListCommand({ client }) : sub === 'check' ? await recipeCheckCommand({ client, config, site: argValue(args, '--site') }) : sub === 'apply' ? await recipeApplyCommand({ client, config, site: argValue(args, '--site'), recipeId: rest[0] }) : (() => { throw new Error(`Sous-commande inconnue: recipe ${sub ?? ''}\n${USAGE}`) })()
    console.log(JSON.stringify(result, null, 2))
    return
  }
  if (cmd === 'canvas' && sub === 'validate') {
    const result = await canvasValidateCommand({ client, config, site: argValue(args, '--site'), filePath: rest.find((arg) => !arg.startsWith('--')) })
    console.log(JSON.stringify(result, null, 2))
    return
  }
  if (cmd === 'blueprint') {
    if (sub === 'diff') return console.log(JSON.stringify(await blueprintDiffCommand({ cwd, client, config }), null, 2))
    if (sub === 'plan') return console.log(JSON.stringify(await blueprintPlanCommand({ cwd, client, config }), null, 2))
    if (sub === 'apply') return console.log(JSON.stringify(await blueprintApplyCommand({ cwd, client, config, dryRun: args.includes('--dry-run') }), null, 2))
    throw new Error(`Sous-commande inconnue: blueprint ${sub ?? ''}\n${USAGE}`)
  }
  if (cmd === 'sdk' && sub === 'generate') {
    const r = await sdkGenerateCommand({ cwd, client, outDir: argValue(args, '--out') ?? 'generated' })
    console.log(`✔ SDK généré dans ${r.outDir} (${r.paths} routes)`)
    return
  }
  if (cmd === 'mcp' && sub === 'configure') {
    const r = await mcpConfigureCommand({ cwd, baseUrl: config.baseUrl })
    console.log(`✔ ${r.path} → ${r.url}`)
    return
  }
  console.log(USAGE)
  if (cmd && cmd !== 'help' && cmd !== '--help') process.exitCode = 1
}

main().catch((err) => {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
})
