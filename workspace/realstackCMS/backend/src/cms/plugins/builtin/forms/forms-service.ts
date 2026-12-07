import { ApiError } from '../../../../lib/errors.js'
import type { EventBus } from '../../../events/event-bus.js'
import type { FormDef, FormStore, Submission } from './forms-store.js'
import { computeFormValues, validateSubmissionV2 } from './forms-logic.js'
import { createMappedContent } from './forms-content-creator.js'
import { assertSubmitAccess, editToken } from './forms-moderation.js'
import type { ActorContext } from '../../../auth/authorizer.js'
import type { NotificationStore } from '../../../events/notification-store.js'
import { indexMentionNotifications } from '../../../events/notification-store.js'

export const FORMS_NOTIFY_QUEUE = 'forms-notify'
const RATE_WINDOW_MS = 60_000
const RATE_MAX_PER_IP = 5

export interface FormsServiceDeps {
  store: FormStore
  events?: EventBus
  notifications?: NotificationStore
  enqueue?: (queue: string, name: string, payload: unknown) => Promise<unknown>
  documents?: Parameters<typeof createMappedContent>[0]
}

/** Rate-limit mémoire par IP (fenêtre glissante 60 s). */
export function createIpRateLimiter(max = RATE_MAX_PER_IP, windowMs = RATE_WINDOW_MS) {
  const hits = new Map<string, number[]>()
  return {
    check(ip: string | null): boolean {
      if (!ip) return true
      const now = Date.now()
      const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs)
      if (recent.length >= max) return false
      recent.push(now)
      hits.set(ip, recent)
      return true
    },
  }
}

/** Validation des champs requis + types simples. */
export function validateSubmission(form: FormDef, data: Record<string, unknown>): string[] {
  const errors: string[] = []
  for (const field of form.fields) {
    const value = data[field.name]
    if (field.required && (value === undefined || value === null || value === '')) errors.push(`Champ requis : ${field.name}`)
    if (value !== undefined && value !== null && value !== '') {
      if (field.type === 'email' && typeof value === 'string' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) errors.push(`Email invalide : ${field.name}`)
      if (field.type === 'number' && typeof value !== 'number' && Number.isNaN(Number(value))) errors.push(`Nombre invalide : ${field.name}`)
    }
  }
  return errors
}

export interface SubmitResult {
  ok: boolean
  status: 'received' | 'spam' | 'invalid'
  submission?: Submission
  errors?: string[]
  editToken?: string
}

/** Soumission publique : honeypot anti-spam, rate-limit IP, validation, événement + job notify. */
export async function submitForm(deps: FormsServiceDeps, input: { siteId: string; formUid: string; data: Record<string, unknown>; ip?: string | null; draft?: boolean; actor?: ActorContext | null; ownerUserId?: string | null; callerRole?: string }, limiter = createIpRateLimiter()): Promise<SubmitResult> {
  const form = await deps.store.findFormByUid(input.siteId, input.formUid)
  if (!form || form.status !== 'published') throw new ApiError(404, 'FORM_NOT_FOUND', 'Formulaire introuvable.')
  assertSubmitAccess(form, input.actor ?? null, input.callerRole)
  if (form.honeypot && input.data[form.honeypot]) {
    const submission = await deps.store.createSubmission({ siteId: input.siteId, formId: form.id, data: {}, ip: input.ip, status: 'spam' })
    return { ok: true, status: 'spam', submission }
  }
  if (!limiter.check(input.ip ?? null)) throw new ApiError(429, 'RATE_LIMITED', 'Trop de soumissions, réessayez plus tard.')
  const computed = computeFormValues(form.fields, input.data)
  const errors = input.draft ? [] : validateSubmissionV2(form, input.data, computed)
  if (errors.length > 0) return { ok: false, status: 'invalid', errors }
  const moderationStatus = input.draft ? 'draft' : form.moderationEnabled ? 'pending' : 'published'
  const token = (form.accessPolicy as { editOwn?: boolean } | undefined)?.editOwn ? editToken() : undefined
  let submission = await deps.store.createSubmission({ siteId: input.siteId, formId: form.id, data: input.data, ip: input.ip, computed, moderationStatus, ownerUserId: input.ownerUserId ?? (input.actor?.type === 'user' ? input.actor.id : null), editTokenHash: token?.hash })
  if (form.contentMapping && moderationStatus === 'published' && deps.documents) {
    const targetDocumentId = await createMappedContent(deps.documents, form, submission)
    if (targetDocumentId) submission = await deps.store.updateSubmission(submission.id, { targetDocumentId, computed, moderationStatus }) ?? submission
  }
  await indexMentionNotifications(deps.notifications, deps.events, { siteId: input.siteId, entityUid: form.entityUid ?? 'form', documentId: submission.targetDocumentId ?? submission.id, content: input.data })
  await deps.events?.emit({ type: 'form.submitted', siteId: input.siteId, documentId: form.id, entityUid: form.entityUid ?? undefined, payload: { formUid: form.uid, submissionId: submission.id, moderationStatus: submission.moderationStatus } })
  await deps.enqueue?.(FORMS_NOTIFY_QUEUE, 'notify', { siteId: input.siteId, formUid: form.uid, submissionId: submission.id }).catch(() => undefined)
  return { ok: true, status: 'received', submission, editToken: token?.token }
}
