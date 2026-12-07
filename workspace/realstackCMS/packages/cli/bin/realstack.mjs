#!/usr/bin/env node
import { resolveConfig, createApiClient } from '../src/http.mjs'
import { initCommand } from '../src/commands/init.mjs'
import { blueprintApplyCommand, blueprintDiffCommand, blueprintPlanCommand } from '../src/commands/blueprint.mjs'
import { sdkGenerateCommand } from '../src/commands/sdk.mjs'
import { mcpConfigureCommand } from '../src/commands/mcp.mjs'
import { runAuditCommand } from '../src/commands/audit.mjs'
import { typesGenerateCommand } from '../src/commands/types.mjs'
import { exportCommand, importCommand, parseTransferArgs, transferCommand } from '../src/commands/transfer.mjs'
import { recipeApplyCommand, recipeCheckCommand, recipeListCommand } from '../src/commands/recipes.mjs'
import { canvasGenerateCommand, canvasValidateCommand } from '../src/commands/canvas.mjs'
import { USAGE } from '../src/usage.mjs'
import { snapshotDiffCommand } from '../src/commands/snapshot.mjs'
import { runFormsCommand } from '../src/commands/forms.mjs'; import { runThemeCommand } from '../src/commands/theme.mjs'
import { runContentCommand, runDocsCommand } from '../src/commands/content.mjs'
import { runSearchCommand } from '../src/commands/search.mjs'
import { runSitesUsersCommand } from '../src/commands/sites-users.mjs'
import { notificationsListCommand, notificationsReadCommand } from '../src/commands/notifications.mjs'
import { runAuthorsCommand } from '../src/commands/authors.mjs'; import { manifestCommand } from '../src/commands/manifest.mjs'; import { runCommunityCommand } from '../src/commands/community.mjs'; import { analyticsCommand } from '../src/commands/analytics.mjs'; import { commerceCommand } from '../src/commands/commerce.mjs'; import { crmCommand } from '../src/commands/crm.mjs'
import { bookingsCommand } from '../src/commands/bookings.mjs'; import { connectorsCommand } from '../src/commands/connectors.mjs'; import { automationsCommand } from '../src/commands/automations.mjs'; import { subscriptionsCommand } from '../src/commands/subscriptions.mjs'; import { coursesCommand } from '../src/commands/courses.mjs'; import { ticketsCommand } from '../src/commands/tickets.mjs'; import { eventsCommand } from '../src/commands/events.mjs'; import { flagsCommand } from '../src/commands/flags.mjs'; import { affiliatesCommand } from '../src/commands/affiliates.mjs'; import { roadmapCommand } from '../src/commands/roadmap.mjs'; import { jobsCommand } from '../src/commands/jobs.mjs'; import { galleriesCommand } from '../src/commands/galleries.mjs'; import { apikeysCommand } from '../src/commands/apikeys.mjs'; import { quotesCommand } from '../src/commands/quotes.mjs'; import { knowledgeCommand } from '../src/commands/knowledge.mjs'; import { directoryCommand } from '../src/commands/directory.mjs'; import { shortlinksCommand } from '../src/commands/shortlinks.mjs'; import { alertsCommand } from '../src/commands/alerts.mjs'; import { seoauditCommand } from '../src/commands/seoaudit.mjs'; import { badgesCommand } from '../src/commands/badges.mjs'; import { qaCommand } from '../src/commands/qa.mjs'; import { fundraisersCommand } from '../src/commands/fundraisers.mjs'; import { chatCommand } from '../src/commands/chat.mjs'; import { schedulerCommand } from '../src/commands/scheduler.mjs'; import { surveysCommand } from '../src/commands/surveys.mjs'; import { vaultCommand } from '../src/commands/vault.mjs'; import { classifiedsCommand } from '../src/commands/classifieds.mjs'; import { certificatesCommand } from '../src/commands/certificates.mjs'; import { emailsCommand } from '../src/commands/emails.mjs'; import { esignCommand } from '../src/commands/esign.mjs'; import { redirectsCommand } from '../src/commands/redirects.mjs'; import { licensesCommand } from '../src/commands/licenses.mjs'; import { podcastsCommand } from '../src/commands/podcasts.mjs'; import { statusPageCommand } from '../src/commands/status-page.mjs'; import { experimentsCommand } from '../src/commands/experiments.mjs'; import { socialCommand } from '../src/commands/social.mjs'; import { portalCommand } from '../src/commands/portal.mjs'; import { invoicesCommand } from '../src/commands/invoices.mjs'; import { geoLocatorCommand } from '../src/commands/geo-locator.mjs'; import { consentCommand } from '../src/commands/consent.mjs'; import { feedbackCommand } from '../src/commands/feedback.mjs'; import { tablesCommand } from '../src/commands/tables.mjs'; import { brandKitCommand } from '../src/commands/brand-kit.mjs'; import { webhookPortalCommand } from '../src/commands/webhook-portal.mjs'; import { onboardingCommand } from '../src/commands/onboarding.mjs'; import { tasksRunnerCommand } from '../src/commands/tasks-runner.mjs'; import { loyaltyCommand } from '../src/commands/loyalty.mjs'; import { importersCommand } from '../src/commands/importers.mjs'; import { apiMapperCommand } from '../src/commands/api-mapper.mjs'; import { flowsCommand } from '../src/commands/flows.mjs'; import { craftCommand } from '../src/commands/craft.mjs'; import { graphqlCommand } from '../src/commands/graphql.mjs'; import { stagingCommand } from '../src/commands/staging.mjs';
const argValue = (args, flag) => args.indexOf(flag) >= 0 ? args[args.indexOf(flag) + 1] : undefined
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
  if (cmd === 'audit') return runAuditCommand({ client, config, sub, args, argValue, cwd })
  if (cmd === 'sites' || cmd === 'users') {
    console.log(JSON.stringify(await runSitesUsersCommand({ client, command: cmd, args: [sub, ...rest].filter(Boolean) }), null, 2))
    return
  }
  if (cmd === 'notifications') {
    const result = sub === 'list' ? await notificationsListCommand({ client, siteSlug: rest[0], handle: argValue(rest, '--handle'), unread: rest.includes('--unread') }) : sub === 'read' ? await notificationsReadCommand({ client, siteSlug: rest[0], handle: argValue(rest, '--handle'), id: argValue(rest, '--id') }) : (() => { throw new Error(`Unknown notifications command: ${sub ?? ''}\n${USAGE}`) })()
    console.log(JSON.stringify(result, null, 2))
    return
  }
  if (cmd === 'snapshot' && sub === 'diff') {
    console.log(await snapshotDiffCommand({ client, snapshotId: rest[0], json: args.includes('--json') }))
    return
  }
  if (cmd === 'forms') return runFormsCommand({ client, config, sub, args, argValue }); if (cmd === 'community') return runCommunityCommand({ client, sub, args, argValue })
  if (cmd === 'authors') return runAuthorsCommand({ client, sub, args })
  if (cmd === 'analytics') return console.log(JSON.stringify(await analyticsCommand({ client, sub, args: rest, argValue }), null, 2)); if (cmd === 'commerce') return console.log(JSON.stringify(await commerceCommand({ client, sub, args: rest, argValue }), null, 2)); if (cmd === 'crm') return console.log(JSON.stringify(await crmCommand({ client, sub, args: rest, argValue }), null, 2)); if(cmd==='geo-locator')return console.log(JSON.stringify(await geoLocatorCommand({client,sub,args:rest}),null,2)); if(cmd==='consent')return console.log(JSON.stringify(await consentCommand({client,sub,args:rest}),null,2)); if(cmd==='feedback')return console.log(JSON.stringify(await feedbackCommand({client,sub,args:rest}),null,2)); if(cmd==='tables')return console.log(JSON.stringify(await tablesCommand({client,sub,args:rest}),null,2)); if(cmd==='brand-kit')return console.log(JSON.stringify(await brandKitCommand({client,sub,args:rest}),null,2)); if(cmd==='webhook-portal')return console.log(JSON.stringify(await webhookPortalCommand({client,sub,args:rest}),null,2)); if(cmd==='onboarding')return console.log(JSON.stringify(await onboardingCommand({client,sub,args:rest}),null,2)); if(cmd==='tasks-runner')return console.log(JSON.stringify(await tasksRunnerCommand({client,sub,args:rest}),null,2)); if(cmd==='loyalty')return console.log(JSON.stringify(await loyaltyCommand({client,sub,args:rest}),null,2)); if(cmd==='importers')return console.log(JSON.stringify(await importersCommand({client,sub,args:rest}),null,2)); if(cmd==='api-mapper')return console.log(JSON.stringify(await apiMapperCommand({client,sub,args:rest}),null,2)); if(cmd==='flows')return console.log(JSON.stringify(await flowsCommand({client,sub,args:rest}),null,2)); if(cmd==='craft')return console.log(JSON.stringify(await craftCommand({client,sub,args:rest}),null,2)); if(cmd==='graphql')return console.log(JSON.stringify(await graphqlCommand({client,sub,args:rest}),null,2)); if(cmd==='staging')return console.log(JSON.stringify(await stagingCommand({client,sub,args:rest}),null,2));
  if (cmd === 'bookings') return console.log(JSON.stringify(await bookingsCommand({client,sub,args:rest}),null,2)); if(cmd==='connectors')return console.log(JSON.stringify(await connectorsCommand({client,sub,args:rest}),null,2)); if(cmd==='automations')return console.log(JSON.stringify(await automationsCommand({client,sub,args:rest}),null,2)); if(cmd==='subscriptions')return console.log(JSON.stringify(await subscriptionsCommand({client,sub,args:rest}),null,2)); if(cmd==='courses')return console.log(JSON.stringify(await coursesCommand({client,sub,args:rest}),null,2)); if(cmd==='tickets')return console.log(JSON.stringify(await ticketsCommand({client,sub,args:rest}),null,2)); if(cmd==='events')return console.log(JSON.stringify(await eventsCommand({client,sub,args:rest}),null,2)); if(cmd==='flags')return console.log(JSON.stringify(await flagsCommand({client,sub,args:rest}),null,2)); if(cmd==='affiliates')return console.log(JSON.stringify(await affiliatesCommand({client,sub,args:rest}),null,2)); if(cmd==='roadmap')return console.log(JSON.stringify(await roadmapCommand({client,sub,args:rest}),null,2)); if(cmd==='jobs')return console.log(JSON.stringify(await jobsCommand({client,sub,args:rest}),null,2)); if(cmd==='galleries')return console.log(JSON.stringify(await galleriesCommand({client,sub,args:rest}),null,2)); if(cmd==='apikeys')return console.log(JSON.stringify(await apikeysCommand({client,sub,args:rest}),null,2)); if(cmd==='quotes')return console.log(JSON.stringify(await quotesCommand({client,sub,args:rest}),null,2)); if(cmd==='knowledge')return console.log(JSON.stringify(await knowledgeCommand({client,sub,args:rest}),null,2)); if(cmd==='directory')return console.log(JSON.stringify(await directoryCommand({client,sub,args:rest}),null,2)); if(cmd==='shortlinks')return console.log(JSON.stringify(await shortlinksCommand({client,sub,args:rest}),null,2)); if(cmd==='alerts')return console.log(JSON.stringify(await alertsCommand({client,sub,args:rest}),null,2)); if(cmd==='seoaudit')return console.log(JSON.stringify(await seoauditCommand({client,sub,args:rest}),null,2)); if(cmd==='badges')return console.log(JSON.stringify(await badgesCommand({client,sub,args:rest}),null,2)); if(cmd==='qa')return console.log(JSON.stringify(await qaCommand({client,sub,args:rest}),null,2)); if(cmd==='fundraisers')return console.log(JSON.stringify(await fundraisersCommand({client,sub,args:rest}),null,2)); if(cmd==='chat')return console.log(JSON.stringify(await chatCommand({client,sub,args:rest}),null,2)); if(cmd==='scheduler')return console.log(JSON.stringify(await schedulerCommand({client,sub,args:rest}),null,2)); if(cmd==='surveys')return console.log(JSON.stringify(await surveysCommand({client,sub,args:rest}),null,2)); if(cmd==='vault')return console.log(JSON.stringify(await vaultCommand({client,sub,args:rest}),null,2)); if(cmd==='classifieds')return console.log(JSON.stringify(await classifiedsCommand({client,sub,args:rest}),null,2)); if(cmd==='certificates')return console.log(JSON.stringify(await certificatesCommand({client,sub,args:rest}),null,2)); if(cmd==='emails')return console.log(JSON.stringify(await emailsCommand({client,sub,args:rest}),null,2)); if(cmd==='esign')return console.log(JSON.stringify(await esignCommand({client,sub,args:rest}),null,2)); if(cmd==='redirects')return console.log(JSON.stringify(await redirectsCommand({client,sub,args:rest}),null,2)); if(cmd==='licenses')return console.log(JSON.stringify(await licensesCommand({client,sub,args:rest}),null,2)); if(cmd==='podcasts')return console.log(JSON.stringify(await podcastsCommand({client,sub,args:rest}),null,2)); if(cmd==='status-page')return console.log(JSON.stringify(await statusPageCommand({client,sub,args:rest}),null,2)); if(cmd==='experiments')return console.log(JSON.stringify(await experimentsCommand({client,sub,args:rest}),null,2)); if(cmd==='social')return console.log(JSON.stringify(await socialCommand({client,sub,args:rest}),null,2)); if(cmd==='portal')return console.log(JSON.stringify(await portalCommand({client,sub,args:rest}),null,2)); if(cmd==='invoices')return console.log(JSON.stringify(await invoicesCommand({client,sub,args:rest}),null,2))
  if (cmd === 'manifest') return console.log(JSON.stringify(await manifestCommand({ client, siteSlug: sub }), null, 2))
  if (cmd === 'theme') return runThemeCommand({ client, config, sub, args, argValue })
  if (cmd === 'content') return runContentCommand({ client, config, sub, args, argValue })
  if (cmd === 'docs') return console.log(JSON.stringify(await runDocsCommand({ client, sub, args: rest }), null, 2))
  if (cmd === 'search') return console.log(await runSearchCommand({ client, config, siteArg: sub, rest, argValue }))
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
  if (cmd === 'canvas' && sub === 'generate') {
    const result = await canvasGenerateCommand({ client, config, site: argValue(args, '--site'), prompt: rest.find((arg) => !arg.startsWith('--')), entityUid: argValue(args, '--entity') })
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
  console.log(USAGE); if (cmd && cmd !== 'help' && cmd !== '--help') process.exitCode = 1
}
main().catch((err) => { console.error(`✖ ${err.message}`); process.exitCode = 1 })
