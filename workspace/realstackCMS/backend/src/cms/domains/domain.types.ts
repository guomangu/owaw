import { z } from 'zod'
import { ApiError } from '../../lib/errors.js'

export const DOMAIN_ROLES = ['primary', 'alias', 'preview', 'api'] as const
export type DomainRole = (typeof DOMAIN_ROLES)[number]

export const DNS_STATUSES = ['pending', 'verified', 'failed'] as const
export type DnsStatus = (typeof DNS_STATUSES)[number]

export const TLS_STATUSES = ['pending', 'active', 'error'] as const
export type TlsStatus = (typeof TLS_STATUSES)[number]

export interface DomainDef {
  id: string
  siteId: string
  hostname: string
  role: DomainRole
  redirectToPrimary: boolean
  verificationToken: string
  dnsStatus: DnsStatus
  tlsStatus: TlsStatus
  verifiedAt: string | null
  lastCheckedAt: string | null
  createdAt: string
}

export interface DomainInput {
  hostname: string
  role?: DomainRole
  redirectToPrimary?: boolean
}

export type DomainPatch = Partial<Pick<DomainInput, 'role' | 'redirectToPrimary'>>

export const DomainInputSchema = z.object({
  hostname: z.string().trim().min(3).max(255),
  role: z.enum(DOMAIN_ROLES).default('alias'),
  redirectToPrimary: z.boolean().default(false),
})

export const DomainPatchSchema = z.object({
  role: z.enum(DOMAIN_ROLES).optional(),
  redirectToPrimary: z.boolean().optional(),
})

/**
 * Normalise un nom d'hôte : minuscules, sans schéma ni port ni slash final.
 * Lève 400 INVALID_HOSTNAME si le format est invalide.
 */
export function normalizeHostname(raw: string): string {
  let host = raw.trim().toLowerCase()
  host = host.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  host = host.split('/')[0].split(':')[0].replace(/\.$/, '')
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) {
    throw new ApiError(400, 'INVALID_HOSTNAME', `Nom d'hôte invalide : "${raw}".`)
  }
  return host
}

/** Variante sûre (retourne null au lieu de lever) pour les en-têtes Host. */
export function normalizeHostnameSafe(raw: string | undefined | null): string | null {
  if (!raw) return null
  try {
    return normalizeHostname(raw)
  } catch {
    return null
  }
}
