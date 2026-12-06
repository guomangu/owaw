import type { CmsEntityType } from '../types';

export interface FieldDraft {
  name: string;
  type: string;
  target: string;
  cardinality: string;
  inverse: boolean;
}

/** Construit le corps POST d'ajout de champ (relation => relationConfig avec champ inverse auto). */
export function buildFieldBody(entity: CmsEntityType, draft: FieldDraft): Record<string, unknown> {
  const name = draft.name.trim();
  const body: Record<string, unknown> = { name, label: name, fieldType: draft.type };
  if (draft.type === 'relation') {
    body.relationConfig = {
      targetEntityUid: draft.target,
      cardinality: draft.cardinality,
      ...(draft.inverse ? { inverseField: `${entity.uid}s` } : {}),
    };
  }
  return body;
}
