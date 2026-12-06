import { useState } from 'react';
import { ThemedText } from '@/components/themed-text';
import { GlassSurface } from '@/components/glass-surface';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';
import type { CmsEntityType, CmsField } from '../types';
import { FieldConfigPanel } from './field-config-panel';
import { RelationPickerBubble } from './relation-picker-bubble';

export function FieldAddBubble({ siteSlug, entity, entities, onDone, onClose }: { siteSlug: string; entity: CmsEntityType; entities: CmsEntityType[]; onDone: () => void; onClose: () => void }) {
  const theme = useTheme(); const [target, setTarget] = useState(entities[0]?.uid ?? '');
  const [cardinality, setCardinality] = useState('manyToOne'); const [inverse, setInverse] = useState(true); const [error, setError] = useState('');
  const save = async (field: CmsField & Record<string, unknown>) => {
    try {
      await cmsAdmin.addField(siteSlug, entity.uid, { ...field, ...(field.fieldType === 'relation' ? { relationConfig: { targetEntityUid: target, cardinality, ...(inverse ? { inverseField: `${entity.uid}s` } : {}) } } : {}) });
      onDone(); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Ajout impossible.'); }
  };
  return <GlassSurface depth={3}>
    <ThemedText type="smallBold">+ Champ sur {entity.displayName}</ThemedText>
    <FieldConfigPanel onSave={(field) => void save(field as unknown as CmsField & Record<string, unknown>)} fields={entity.fields.map((field) => field.name)} />
    {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
    <RelationPickerBubble entity={entity} entities={entities} target={target} setTarget={setTarget} cardinality={cardinality} setCardinality={setCardinality} inverse={inverse} setInverse={setInverse} />
  </GlassSurface>;
}
