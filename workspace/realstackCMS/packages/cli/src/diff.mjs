/** Diff structural blueprint local vs distant — miroir JS de backend/src/cms/ai/blueprint-diff.ts. */
const SECTIONS = ['entityTypes', 'components', 'cardTemplates', 'views', 'pages', 'taxonomies', 'globalRegions']
const UID_KEY = { entityTypes: 'uid', components: 'uid', cardTemplates: 'uid', views: 'uid', pages: 'slug', taxonomies: 'uid', globalRegions: 'slug' }

export function diffBlueprints(local, remote) {
  const entries = []
  const warnings = []
  for (const section of SECTIONS) {
    const key = UID_KEY[section]
    const localItems = local[section] ?? []
    const remoteItems = remote[section] ?? []
    const remoteByUid = new Map(remoteItems.map((r) => [String(r[key] ?? (section === 'globalRegions' ? r.uid : undefined)), r]))
    const localUids = new Set()
    for (const item of localItems) {
      const uid = String(item[key] ?? (section === 'globalRegions' ? item.uid : undefined))
      localUids.add(uid)
      const existing = remoteByUid.get(uid)
      const action = !existing ? 'create' : JSON.stringify(existing) === JSON.stringify(item) ? 'unchanged' : 'update'
      entries.push({ section, uid, action, destructive: false })
    }
    for (const item of remoteItems) {
      const uid = String(item[key] ?? (section === 'globalRegions' ? item.uid : undefined))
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
