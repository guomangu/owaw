import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsContent } from '../api/cms-content-client';
import type { CmsDocument } from '../types';

/** Bulle d'\u00e9dition rapide 1 champ : PATCH optimiste avec micro-spinner (z\u00e9ro CLS). */
export function InlineDocBubble({
  siteSlug,
  entityUid,
  doc,
  field,
  onSaved,
  onClose,
}: {
  siteSlug: string;
  entityUid: string;
  doc: CmsDocument;
  field?: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const firstField = field ?? Object.keys(doc.data)[0] ?? '';
  const [value, setValue] = useState(String(doc.data[firstField] ?? ''));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!firstField) return;
    setSaving(true);
    setError(null);
    try {
      await cmsContent.update(siteSlug, entityUid, doc.id, { data: { [firstField]: value } }, undefined, `doc-${doc.id}-${firstField}-${Date.now()}`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassSurface depth={3}>
      <ThemedText type="smallBold">
        {saving ? '⟳ ' : ''}Éditer « {firstField} »
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={setValue}
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder, opacity: saving ? 0.6 : 1 }]}
        placeholderTextColor={theme.textSecondary}
      />
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void save()}
          disabled={saving}
          style={[styles.tagButton, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
          <ThemedText style={styles.tagText}>{saving ? '…' : 'Enregistrer'}</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.tagButton, { backgroundColor: theme.backgroundElement, borderRadius: Radius.pill }]}>
          <ThemedText style={{ color: theme.text }}>Fermer</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  row: { flexDirection: 'row', gap: Spacing.two },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
