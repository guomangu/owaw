export interface JobBackoffConfig {
  /** Délai initial en ms (par défaut : 30s). */
  initialDelayMs?: number
  /** Multiplicateur exponentiel (par défaut : 2). */
  multiplier?: number
  /** Plafond du délai en ms (par défaut : 15 min). */
  maxDelayMs?: number
  /** Pourcentage de jitter aléatoire (par défaut : 10%). */
  jitterPercent?: number
  /** Source injectable pour rendre les tests de jitter déterministes. */
  random?: () => number
}

const DEFAULT_CONFIG: JobBackoffConfig = {
  initialDelayMs: 30_000,
  multiplier: 2,
  maxDelayMs: 15 * 60_000,
  jitterPercent: 10,
}

/** Calcule le délai de retry avec backoff exponentiel et jitter. */
export function calculateBackoffDelay(attempt: number, config?: JobBackoffConfig): number {
  const c = { ...DEFAULT_CONFIG, ...config }
  if (!Number.isFinite(attempt) || attempt <= 0) return 0
  const delay = Math.min(c.initialDelayMs! * Math.pow(c.multiplier!, attempt - 1), c.maxDelayMs!)
  const random = Math.min(1, Math.max(0, (c.random ?? Math.random)()))
  const jitter = (random * 2 - 1) * (delay * (c.jitterPercent! / 100))
  return Math.min(c.maxDelayMs!, Math.max(0, Math.round(delay + jitter)))
}

/** Classifie une erreur HTTP en fonction de son code. */
export function classifyHttpStatus(status: number): 'retryable' | 'permanent' | 'fatal' {
  if (status >= 400 && status < 500) {
    // 4xx : erreurs client permanentes
    return status === 429 ? 'retryable' : 'permanent'
  }
  if (status >= 500 && status < 600) {
    // 5xx : erreurs serveur retryables
    return 'retryable'
  }
  return 'fatal'
}

/** Détermine si un job doit être retenté selon la classification HTTP. */
export function shouldRetry(error: unknown, status?: number): boolean {
  if (status !== undefined) {
    const classification = classifyHttpStatus(status)
    return classification === 'retryable'
  }
  // Si pas de status, on considère que c'est une erreur réseau ou fatale
  return false
}
