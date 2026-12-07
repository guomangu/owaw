/**
 * Sch\u00e9ma Drizzle partag\u00e9 entre le backend et le harvester (SOURCE UNIQUE).
 *
 * Le harvester monte ce dossier en lecture seule (`:ro,z`) via shared-db.
 * Toute \u00e9volution de structure se fait dans `./schema/*.ts` + une migration SQL.
 */
export * from './schema/legacy.js'
export * from './schema/sites.js'
export * from './schema/entities.js'
export * from './schema/documents.js'
export * from './schema/revisions-media.js'
export * from './schema/presentation.js'
export * from './schema/auth-ai.js'
export * from './schema/domains.js'
export * from './schema/webhooks.js'
export * from './schema/expo.js'
export * from './schema/users-auth.js'
export * from './schema/collaboration.js'
export * from './schema/seo.js'
export * from './schema/dlq.js'
export * from './schema/components.js'
export * from './schema/releases.js'
export * from './schema/embeddings.js'
export * from './schema/forms.js'
export * from './schema/entity-groups.js'
export * from './schema/media-folders.js'
export * from './schema/workflows.js'
export * from './schema/end-users.js'
export * from './schema/canvas.js'
export * from './schema/taxonomies.js'
export * from './schema/notifications.js'
export * from './schema/bookmarks.js'
