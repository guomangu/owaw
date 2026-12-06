import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import type { MiddlewareHandler } from 'hono'

const als = new AsyncLocalStorage<{ requestId: string }>()

export function newRequestId(): string {
  return randomUUID()
}

/** Middleware : propage `x-request-id` (reçu ou généré) dans le contexte et la réponse. */
export function requestIdMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const header = c.req.header('x-request-id')
    const id = header && header.length <= 64 ? header : newRequestId()
    c.header('x-request-id', id)
    await als.run({ requestId: id }, next)
  }
}

/** requestId courant (dans un handler après le middleware), sinon undefined. */
export function getRequestId(): string | undefined {
  return als.getStore()?.requestId
}

/** Log structuré JSON (une ligne) avec requestId corrélé backend ↔ harvester. */
export function logJson(level: 'info' | 'warn' | 'error', message: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ level, message, requestId: getRequestId() ?? null, ts: new Date().toISOString(), ...fields })
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}
