import { createHmac, timingSafeEqual } from 'node:crypto'

/** Signe un payload webhook : en-tête `X-RealStack-Signature: t=<ts>,v1=<hmac>` (HMAC-SHA256 de `<ts>.<payload>`). */
export function signWebhookPayload(secret: string, payload: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const mac = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex')
  return `t=${timestamp},v1=${mac}`
}

/** Vérifie une signature avec tolérance anti-rejeu (timestamp) et comparaison timing-safe. */
export function verifyWebhookSignature(
  secret: string,
  header: string,
  payload: string,
  toleranceSec = 300,
  now = Math.floor(Date.now() / 1000)
): boolean {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')))
  const t = Number(parts.t)
  const v1 = parts.v1
  if (!Number.isFinite(t) || !v1) return false
  if (Math.abs(now - t) > toleranceSec) return false
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')
  const a = Buffer.from(v1)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
