/** Compteurs Prometheus minimaux (process + métriques métier incrémentées par le code). */
const counters = new Map<string, { help: string; labels: Map<string, number> }>()

export function incCounter(name: string, help: string, labelKey = '', labelValue = ''): void {
  let entry = counters.get(name)
  if (!entry) {
    entry = { help, labels: new Map() }
    counters.set(name, entry)
  }
  const key = labelKey ? `${labelKey}=${labelValue}` : ''
  entry.labels.set(key, (entry.labels.get(key) ?? 0) + 1)
}

/** Rendu texte au format Prometheus (exposition /metrics). */
export function renderPrometheus(): string {
  const lines: string[] = []
  for (const [name, entry] of counters) {
    lines.push(`# HELP ${name} ${entry.help}`, `# TYPE ${name} counter`)
    for (const [key, value] of entry.labels) {
      lines.push(key ? `${name}{${key}} ${value}` : `${name} ${value}`)
    }
  }
  lines.push(`# HELP process_uptime_seconds Uptime du processus`, `# TYPE process_uptime_seconds gauge`, `process_uptime_seconds ${Math.round(process.uptime())}`)
  return `${lines.join('\n')}\n`
}
