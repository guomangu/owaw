import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsContent } from '../api/cms-content-client';
import type { CmsEntityType } from '../types';

/** Génère un slug et une clé d'idempotence hors du corps de rendu React. */
function buildDraftIdentity(uid: string): { fallbackSlug: string; idemKey: string } {
  const stamp = Date.now();
  return {
    fallbackSlug: `${uid}-${stamp.toString(36)}`,
    idemKey: `new-${uid}-${stamp}`,
  };
}

/** Formulaire de création d'un document généré depuis les champs de l'entité (1 bulle, zéro code). */
export function DocCreateBubble({ siteSlug, entity, onCreated, onClose }: { siteSlug: string; entity: CmsEntityType; onCreated: () => void; onClose: () => void }) {
  const theme = useTheme();
  const editable = entity.fields.filter((f) => ['string', 'slug', 'text', 'number', 'boolean', 'date', 'enum'].includes(f.fieldType));
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (name: string, v: string) => setValues((prev) => ({ ...prev, [name]: v }));

  const create = async () => {
    setSaving(true);
    setError(null);
    try {
      const data: Record<string, unknown> = {};
      for (const f of editable) {
        const raw = (values[f.name] ?? '').trim();
        if (!raw) continue;
        if (f.fieldType === 'number') data[f.name] = Number(raw);
        else if (f.fieldType === 'boolean') data[f.name] = raw === 'true';
        else data[f.name] = raw;
      }
      const firstString = editable.find((f) => f.fieldType === 'string' || f.fieldType === 'slug');
      const { fallbackSlug, idemKey } = buildDraftIdentity(entity.uid);
      const slug = String(data[firstString?.name ?? ''] ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || fallbackSlug;
      await cmsContent.create(siteSlug, entity.uid, { data, slug, status: 'draft' }, undefined, idemKey);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassSurface depth={3}>
      <ThemedText type="smallBold">+ Nouveau « {entity.displayName} »</ThemedText>
      {editable.length === 0 ? (
        <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>
          Cette fiche n’a pas de champ simple — ajoutez d’abord un champ texte dans l’onglet Entités.
        </ThemedText>
      ) : (
        editable.map((f) => (
          <View key={f.name}>
            <ThemedText style={{ fontSize: 13, color: theme.textSecondary }}>
              {f.label || f.name}
              {f.required ? ' *' : ''}
            </ThemedText>
            {f.fieldType === 'boolean' ? (
              <View style={styles.row}>
                {['true', 'false'].map((opt) => (
                  <Pressable
                    key={opt}
                    accessibilityRole="button"
                    onPress={() => set(f.name, opt)}
                    style={[
                      styles.choice,
                      {
                        backgroundColor: (values[f.name] ?? 'false') === opt ? theme.accent : theme.backgroundElement,
                        borderColor: theme.glassBorder,
                      },
                    ]}>
                    <ThemedText style={{ color: (values[f.name] ?? 'false') === opt ? '#ffffff' : theme.text }}>{opt === 'true' ? 'Oui' : 'Non'}</ThemedText>
                  </Pressable>
                ))}
              </View>
            ) : (
              <TextInput
                value={values[f.name] ?? ''}
                onChangeText={(v) => set(f.name, v)}
                placeholder={f.fieldType === 'number' ? '0' : f.fieldType === 'date' ? 'AAAA-MM-JJ' : f.label || f.name}
                keyboardType={f.fieldType === 'number' ? 'numeric' : 'default'}
                autoCapitalize="none"
                multiline={f.fieldType === 'text'}
                style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
                placeholderTextColor={theme.textSecondary}
              />
            )}
          </View>
        ))
      )}
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void create()}
          disabled={saving || editable.length === 0}
          style={[styles.button, { backgroundColor: theme.accent, opacity: saving || editable.length === 0 ? 0.5 : 1 }]}>
          <ThemedText style={styles.buttonText}>{saving ? '…' : 'Créer'}</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={{ color: theme.text }}>Fermer</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  row: { flexDirection: 'row', gap: Spacing.two },
  choice: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center' },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
