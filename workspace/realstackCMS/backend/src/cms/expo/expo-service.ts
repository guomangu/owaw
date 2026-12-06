import { createHmac, timingSafeEqual } from 'node:crypto'
import type { DomainStore } from '../domains/domain-store.js'
import type { ExpoAppDef } from './expo.types.js'

/** Construit l'app.config dynamique qu'un projet Expo local tire depuis le CMS. */
export function buildAppConfig(app: ExpoAppDef, siteSlug: string, verifiedHostnames: string[]): Record<string, unknown> {
  return {
    expo: {
      name: app.name,
      slug: app.slug,
      version: app.runtimeVersion,
      runtimeVersion: app.runtimeVersion,
      orientation: 'default',
      ios: app.iosBundleId ? { bundleIdentifier: app.iosBundleId, associatedDomains: verifiedHostnames.map((h) => `applinks:${h}`) } : { associatedDomains: verifiedHostnames.map((h) => `applinks:${h}`) },
      android: app.androidPackage
        ? { package: app.androidPackage, intentFilters: verifiedHostnames.map((h) => ({ action: 'VIEW', autoVerify: true, data: [{ scheme: 'https', host: h }], category: ['BROWSABLE', 'DEFAULT'] })) }
        : undefined,
      extra: { siteSlug, cms: { appId: app.id, featureFlags: app.featureFlags } },
      plugins: [],
    },
    branding: app.branding,
    navigation: app.navigation,
  }
}

/** Deep link de preview signé (TTL 10 min) : `myapp://preview?site=...&exp=...&sig=...`. */
export function signPreviewLink(appSlug: string, siteSlug: string, secret: string, ttlSec = 600, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSec
  const payload = `${appSlug}:${siteSlug}:${exp}`
  const sig = createHmac('sha256', secret).update(payload).digest('hex').slice(0, 32)
  return `myapp://preview?site=${encodeURIComponent(siteSlug)}&app=${encodeURIComponent(appSlug)}&exp=${exp}&sig=${sig}`
}

/** Vérifie un deep link de preview (signature timing-safe + expiry). */
export function verifyPreviewLink(link: string, appSlug: string, siteSlug: string, secret: string, now = Date.now()): boolean {
  try {
    const url = new URL(link)
    if (url.protocol !== 'myapp:' || (url.host !== 'preview' && !url.pathname.endsWith('/preview') && url.pathname !== 'preview')) return false
    const exp = Number(url.searchParams.get('exp'))
    const sig = url.searchParams.get('sig') ?? ''
    if (!Number.isFinite(exp) || exp * 1000 < now) return false
    const payload = `${appSlug}:${siteSlug}:${exp}`
    const expected = createHmac('sha256', secret).update(payload).digest('hex').slice(0, 32)
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    return a.length === b.length && timingSafeEqual(a, b)
  } catch {
    return false
  }
}

/** Domaines vérifiés d'un site (pour associatedDomains / intentFilters). */
export async function verifiedHostnamesOfSite(domains: DomainStore, siteId: string): Promise<string[]> {
  const all = await domains.listBySite(siteId)
  return all.filter((d) => d.dnsStatus === 'verified').map((d) => d.hostname)
}
