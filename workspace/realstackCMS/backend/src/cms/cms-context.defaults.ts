import { createDrizzleEntityStore } from './admin/entity-store.drizzle.js'
import { createDrizzleFieldStore } from './admin/field-store.drizzle.js'
import { createDrizzleSiteStore } from './admin/site-store.drizzle.js'
import { createDrizzleDocumentStore } from './documents/document-repo-factory.js'
import { createDrizzleCardStore } from './cards/card-repo.js'
import { createDrizzleViewStore } from './views/view-repo.js'
import { createDrizzlePageStore } from './pages/page-store.drizzle.js'
import { createDrizzleAliasStore } from './pages/alias-store.drizzle.js'
import { createDrizzleTokenStore } from './auth/token-store.js'
import { createDrizzleSnapshotStore } from './ai/snapshot-store.js'
import { createDrizzleAuditStore } from './auth/audit-service.js'
import { createDrizzleMediaStore } from './media/media-repo.js'
import { createDrizzleDomainStore } from './domains/domain-store.drizzle.js'
import { createDrizzleWebhookStore } from './webhooks/webhook-store.drizzle.js'
import { createDrizzleExpoStore } from './expo/expo-store.drizzle.js'
import { createDrizzleUserStore } from './auth/user-store.drizzle.js'
import { createDrizzleMemberStore } from './auth/member-store.drizzle.js'
import { createDrizzleComponentStore } from './registry/component-store.drizzle.js'
import { createDrizzleEntityGroupStore } from './admin/entity-group-store.drizzle.js'
import { createDrizzleMediaFolderStore } from './media/media-folder-store.drizzle.js'
import { createDrizzleMediaDamStore } from './media/media-dam-store.drizzle.js'
import { createDrizzleWorkflowStore } from './collaboration/workflow-store.drizzle.js'
import { createDrizzleRoleStore } from './auth/role-store.drizzle.js'
import { createDrizzleEndUserStore } from './auth/end-user-store.drizzle.js'
import { createDrizzleCanvasStore } from './canvas/canvas-store.drizzle.js'
import { PgEmailTemplateStore } from './emails/email-pg-store.js'; import { InMemoryEmailTemplateStore } from './emails/email-store.js'
import { PgEsignStore } from './esign/esign-pg-store.js'; import { InMemoryEsignStore } from './esign/esign-store.js'
import { PgRedirectStore } from './redirects/redirect-pg-store.js'; import { InMemoryRedirectStore } from './redirects/redirect-store.js'
import { PgLicenseStore } from './licenses/license-pg-store.js'; import { InMemoryLicenseStore } from './licenses/license-store.js'
import { PgPodcastStore } from './podcasts/podcast-pg-store.js'; import { InMemoryPodcastStore } from './podcasts/podcast-store.js'
import { getDb } from '../db/client.js'

/** Stores Drizzle/Postgres par défaut du contexte CMS (une seule source de vérité). */
export function createDefaultStores() {
  const hasDb = Boolean(process.env.DATABASE_URL)
  return {
    sites: createDrizzleSiteStore(),
    entities: createDrizzleEntityStore(),
    fields: createDrizzleFieldStore(),
    docStore: createDrizzleDocumentStore(),
    cards: createDrizzleCardStore(),
    views: createDrizzleViewStore(),
    pages: createDrizzlePageStore(),
    aliases: createDrizzleAliasStore(),
    tokens: createDrizzleTokenStore(),
    snapshots: createDrizzleSnapshotStore(),
    audit: createDrizzleAuditStore(),
    media: createDrizzleMediaStore(),
    domains: createDrizzleDomainStore(),
    webhooks: createDrizzleWebhookStore(),
    expo: createDrizzleExpoStore(),
    users: { ...createDrizzleUserStore(), ...createDrizzleMemberStore() },
    components: createDrizzleComponentStore(),
    entityGroups: createDrizzleEntityGroupStore(),
    mediaFolders: createDrizzleMediaFolderStore(),
    mediaDam: createDrizzleMediaDamStore(),
    workflows: createDrizzleWorkflowStore(),
    roles: createDrizzleRoleStore(),
    endUsers: createDrizzleEndUserStore(),
    canvas: createDrizzleCanvasStore(),
    emailTemplates: hasDb ? new PgEmailTemplateStore(getDb()) : new InMemoryEmailTemplateStore(),
    esign: hasDb ? new PgEsignStore(getDb()) : new InMemoryEsignStore(),
    redirects: hasDb ? new PgRedirectStore(getDb()) : new InMemoryRedirectStore(),
    licenses: hasDb ? new PgLicenseStore(getDb()) : new InMemoryLicenseStore(),
    podcasts: hasDb ? new PgPodcastStore(getDb()) : new InMemoryPodcastStore(),
  }
}
