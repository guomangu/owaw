import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsContent } from '../api/cms-content-client';
import type { CmsEntityType } from '../types';
import { buildDocPayload, buildDraftIdentity, EDITABLE_FIELD_TYPES } from './doc-create-helpers';
import { DocCreateFields } from './doc-create-fields';

export function DocCreateBubble({ siteSlug, entity, onCreated, onClose }: { siteSlug: string; entity: CmsEntityType; onCreated: () => void; onClose: () => void }) {
  const theme = useTheme();
  const editable = entity.fields.filter((field) => EDITABLE_FIELD_TYPES.includes(field.fieldType));
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (name: string, value: string) => setValues((previous) => ({ ...previous, [name]: value }));

  const create = async () => {
    setSaving(true);
    setError(null);
    try {
      const data = buildDocPayload(editable, values);
      const firstString = editable.find((field) => ['string', 'slug'].includes(field.fieldType));
      const { fallbackSlug, idemKey } = buildDraftIdentity(entity.uid);
      const slug = String(data[firstString?.name ?? ''] ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || fallbackSlug;
      await cmsContent.create(siteSlug, entity.uid, { data, slug, status: 'draft' }, undefined, idemKey);
      onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Création impossible.');
    } finally { setSaving(false); }
  };

  return <GlassSurface depth={3}>
    <ThemedText type="smallBold">+ Nouveau « {entity.displayName} »</ThemedText>
    {editable.length ? <DocCreateFields fields={editable} values={values} set={set} /> : <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>Cette fiche n’a pas de champ simple — ajoutez d’abord un champ texte dans l’onglet Entités.</ThemedText>}
    {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
    <View style={styles.row}>
      <Pressable accessibilityRole="button" onPress={() => void create()} disabled={saving || !editable.length} style={[styles.button, { backgroundColor: theme.accent, opacity: saving || !editable.length ? 0.5 : 1 }]}>
        <ThemedText style={styles.buttonText}>{saving ? '…' : 'Créer'}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, { backgroundColor: theme.backgroundElement }]}><ThemedText style={{ color: theme.text }}>Fermer</ThemedText></Pressable>
    </View>
  </GlassSurface>;
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: Spacing.two }, button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' }, buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' } });
