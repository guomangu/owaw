/** Formulaire aplati des règles RBAC d'un membre (rowRules/fieldRules) pour l'UI Studio. */
export interface MemberRulesForm {
  roleSlug: string;
  ownOnly: boolean;
  allowedStatuses: string;
  allow: string;
  deny: string;
}

export const ROLE_SLUGS = ['super_admin', 'site_admin', 'editor', 'reviewer', 'viewer'] as const;

const csv = (raw: string): string[] => raw.split(',').map((s) => s.trim()).filter(Boolean);

/** rowRules/fieldRules (JSON) -> champs texte du formulaire (CSV). */
export function rulesToForm(roleSlug: string, rowRules: Record<string, unknown>, fieldRules: Record<string, unknown>): MemberRulesForm {
  return {
    roleSlug,
    ownOnly: Boolean(rowRules.ownOnly),
    allowedStatuses: Array.isArray(rowRules.allowedStatuses) ? (rowRules.allowedStatuses as string[]).join(', ') : '',
    allow: Array.isArray(fieldRules.allow) ? (fieldRules.allow as string[]).join(', ') : '',
    deny: Array.isArray(fieldRules.deny) ? (fieldRules.deny as string[]).join(', ') : '',
  };
}

/** Formulaire -> payload upsertMember (listes vides = règle absente). */
export function formToRules(form: MemberRulesForm): { roleSlug: string; rowRules: Record<string, unknown>; fieldRules: Record<string, unknown> } {
  const allowedStatuses = csv(form.allowedStatuses);
  const allow = csv(form.allow);
  const deny = csv(form.deny);
  return {
    roleSlug: form.roleSlug,
    rowRules: { ...(form.ownOnly ? { ownOnly: true } : {}), ...(allowedStatuses.length > 0 ? { allowedStatuses } : {}) },
    fieldRules: { ...(allow.length > 0 ? { allow } : {}), ...(deny.length > 0 ? { deny } : {}) },
  };
}
