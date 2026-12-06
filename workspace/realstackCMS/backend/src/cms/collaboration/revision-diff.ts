export interface FieldDiff {
  field: string
  revA: unknown
  revB: unknown
  changed: boolean
}

/** Diff structuré champ par champ entre deux snapshots (comparaison profonde JSON, clés triées). */
export function diffData(a: Record<string, unknown>, b: Record<string, unknown>): FieldDiff[] {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
  return keys.map((field) => {
    const va = a[field] ?? null
    const vb = b[field] ?? null
    return { field, revA: va, revB: vb, changed: JSON.stringify(va) !== JSON.stringify(vb) }
  })
}
