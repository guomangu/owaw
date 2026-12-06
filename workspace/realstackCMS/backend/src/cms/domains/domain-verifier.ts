import { promises as dns } from 'node:dns'
import type { DomainDef } from './domain.types.js'

/** Résolveur DNS injectable (node:dns par défaut, fake en tests). */
export interface DnsResolver {
  resolveTxt: (name: string) => Promise<string[][]>
  resolveCname: (name: string) => Promise<string[]>
  resolve4: (name: string) => Promise<string[]>
}

export function createNodeDnsResolver(): DnsResolver {
  return {
    resolveTxt: (name) => dns.resolveTxt(name),
    resolveCname: (name) => dns.resolveCname(name),
    resolve4: (name) => dns.resolve4(name),
  }
}

export interface VerifyOptions {
  resolver?: DnsResolver
  cnameTarget?: string
}

export interface VerifyResult {
  ok: boolean
  reason: string
}

/**
 * Vérification active de propriété DNS :
 * 1. TXT `_realstack-verify.<hôte>` contenant le verification_token ;
 * 2. si une cible CNAME est configurée, CNAME ou A doit pointer dessus.
 */
export async function verifyDomainOwnership(domain: DomainDef, opts: VerifyOptions = {}): Promise<VerifyResult> {
  const resolver = opts.resolver ?? createNodeDnsResolver()
  let txtRecords: string[][] = []
  try {
    txtRecords = await resolver.resolveTxt(`_realstack-verify.${domain.hostname}`)
  } catch {
    return { ok: false, reason: 'TXT _realstack-verify introuvable' }
  }
  const owns = txtRecords.some((record) => record.join('').includes(domain.verificationToken))
  if (!owns) return { ok: false, reason: 'TXT présent mais jeton incorrect' }
  if (opts.cnameTarget) {
    let cname: string[] = []
    let a: string[] = []
    try {
      cname = await resolver.resolveCname(domain.hostname)
    } catch { /* A record possible */ }
    try {
      a = await resolver.resolve4(domain.hostname)
    } catch { /* CNAME possible */ }
    const target = opts.cnameTarget.replace(/\.$/, '')
    const points = cname.some((c) => c.replace(/\.$/, '') === target) || a.length > 0
    if (!points) return { ok: false, reason: `CNAME/A ne pointe pas vers ${opts.cnameTarget}` }
  }
  return { ok: true, reason: 'verified' }
}
