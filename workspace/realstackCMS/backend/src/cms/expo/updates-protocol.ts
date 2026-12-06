import type { ExpoReleaseDef } from './expo.types.js'

export interface ExpoUpdateHeaders {
  platform: 'ios' | 'android' | null
  runtimeVersion: string | null
  channel: string | null
  currentUpdateId: string | null
  protocolVersion: string | null
}

/** Parse les en-têtes standard du protocole Expo Updates envoyés par le client. */
export function parseExpoHeaders(headers: Headers | Record<string, string | undefined>): ExpoUpdateHeaders {
  const get = (name: string): string | null => {
    if (headers instanceof Headers) return headers.get(name)
    return headers[name] ?? headers[name.toLowerCase()] ?? null
  }
  const platform = get('expo-platform')
  return {
    platform: platform === 'ios' || platform === 'android' ? platform : null,
    runtimeVersion: get('expo-runtime-version'),
    channel: get('expo-channel-name') ?? 'production',
    currentUpdateId: get('expo-current-update-id'),
    protocolVersion: get('expo-protocol-version') ?? '0',
  }
}

/** Construit le manifeste conforme Expo Updates pour une release active. */
export function buildUpdatesManifest(release: ExpoReleaseDef, appSlug: string, baseUrl: string): Record<string, unknown> {
  const bundleKey = release.bundleAssetId ?? 'missing-bundle'
  return {
    id: release.id,
    createdAt: release.createdAt,
    runtimeVersion: release.runtimeVersion,
    launchAsset: {
      key: `bundle-${release.id}.hbc`,
      url: `${baseUrl}/api/v1/media/${bundleKey}`,
    },
    assets: (release.assetsManifest ?? []).map((asset) => {
      const a = asset as { key?: string; url?: string }
      return { key: a.key ?? 'asset', url: a.url ?? `${baseUrl}/api/v1/media/${a.key ?? 'asset'}` }
    }),
    extra: { channel: release.channel, commitSha: release.commitSha, appSlug },
  }
}

/** En-têtes de réponse conformes (manifeste servi par le CMS auto-hébergé). */
export function updatesResponseHeaders(): Record<string, string> {
  return {
    'expo-protocol-version': '0',
    'expo-served-by': 'realstack-cms',
    'expo-manifest-format': 'expo tuf',
    'cache-control': 'public, max-age=0, must-revalidate',
  }
}

/** 304 si le client a déjà cette update, 204 si aucune release ne correspond, sinon le manifeste. */
export function selectUpdate(
  currentUpdateId: string | null,
  activeRelease: ExpoReleaseDef | null
): { kind: 'not-modified' } | { kind: 'no-update' } | { kind: 'manifest'; release: ExpoReleaseDef } {
  if (!activeRelease) return { kind: 'no-update' }
  if (currentUpdateId === activeRelease.id) return { kind: 'not-modified' }
  return { kind: 'manifest', release: activeRelease }
}
