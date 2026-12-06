import type { Blueprint } from './blueprint.schema.js'

export interface BlueprintDiffEntry {
  section: string
  uid: string
  action: 'create' | 'update' | 'delete' | 'unchanged'
  destructive: boolean
}

export interface BlueprintDiff {
  entries: BlueprintDiffEntry[]
  summary: { create: number; update: number; delete: number; unchanged: number }
  warnings: string[]
}

const SECTIONS = ['entityTypes', 'components', 'cardTemplates', 'views', 'pages'] as const
const UID_KEY: Record<string, string> = { entityTypes: 'uid', components: 'uid', cardTemplates: 'uid', views: 'uid', pages: 'slug' }

/** Diff structural entre un blueprint local (fichier) et un blueprint distant (export) — lisible, avec alertes destructives. */
export function diffBlueprints(local: Blueprint, remote: Blueprint): BlueprintDiff {
  const entries: BlueprintDiffEntry[] = []
  const warnings: string[] = []
  for (const section of SECTIONS) {
    const key = UID_KEY[section]
    const localItems = (local[section] ?? []) as Record<string, unknown>[]
    const remoteItems = (remote[section] ?? []) as Record<string, unknown>[]
    const remoteByUid = new Map(remoteItems.map((r) => [String(r[key]), r]))
    const localUids = new Set<string>()
    for (const item of localItems) {
      const uid = String(item[key])
      localUids.add(uid)
      const existing = remoteByUid.get(uid)
      const action = !existing ? 'create' : JSON.stringify(existing) === JSON.stringify(item) ? 'unchanged' : 'update'
      entries.push({ section, uid, action, destructive: false })
    }
    for (const item of remoteItems) {
      const uid = String(item[key])
      if (!localUids.has(uid)) {
        entries.push({ section, uid, action: 'delete', destructive: true })
        warnings.push(`Suppression proposée : ${section}/${uid} (présent côté serveur, absent du fichier local).`)
      }
    }
  }
  const summary = { create: 0, update: 0, delete: 0, unchanged: 0 }
  for (const e of entries) summary[e.action] += 1
  return { entries, summary, warnings }
}
