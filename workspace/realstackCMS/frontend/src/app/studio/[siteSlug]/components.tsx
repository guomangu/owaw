import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { ScreenShell } from '@/cms/studio/screen-shell';
import type { CmsComponent } from '@/cms/types';

/** Atelier Composants (D08) : composants réutilisables utilisés par les champs `blocks`/`component`. */
export default function ComponentsScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const components = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listComponents(slug, s), [slug]), `components:${slug}`);
  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [fieldsJson, setFieldsJson] = useState('[{"name":"titre","label":"Titre","fieldType":"string","required":true,"validationRules":{},"uiHints":{},"position":0}]');
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setError(null);
    try {
      const fields = JSON.parse(fieldsJson) as unknown[];
      await cmsAdmin.createComponent(slug, { uid: uid.trim(), displayName: name.trim(), fields });
      setUid('');
      setName('');
      components.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'JSON invalide.');
    }
  };

  const remove = async (c: CmsComponent) => {
    await cmsAdmin.deleteComponent(slug, c.uid);
    components.reload();
  };

  return (
    <ScreenShell title={`Composants — ${slug}`}>
      <GlassSurface depth={2}>
        <ThemedText type="smallBold">Nouveau composant</ThemedText>
        <TextInput value={uid} onChangeText={setUid} placeholder="uid (ex. hero)" placeholderTextColor={theme.textSecondary} style={[{ minHeight: 44, borderWidth: 1, borderColor: theme.glassBorder, borderRadius: Radius.input, paddingHorizontal: Spacing.three, color: theme.text }, styles.mb]} />
        <TextInput value={name} onChangeText={setName} placeholder="Nom affiché" placeholderTextColor={theme.textSecondary} style={[{ minHeight: 44, borderWidth: 1, borderColor: theme.glassBorder, borderRadius: Radius.input, paddingHorizontal: Spacing.three, color: theme.text }, styles.mb]} />
        <TextInput value={fieldsJson} onChangeText={setFieldsJson} placeholder="Champs (JSON)" placeholderTextColor={theme.textSecondary} multiline style={[{ minHeight: 90, borderWidth: 1, borderColor: theme.glassBorder, borderRadius: Radius.input, paddingHorizontal: Spacing.three, color: theme.text }, styles.mb]} />
        {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
        <Pressable accessibilityRole="button" onPress={() => void create()} style={[styles.btn, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
          <ThemedText style={styles.btnText}>Créer</ThemedText>
        </Pressable>
      </GlassSurface>
      <AsyncSection loading={components.loading} error={components.error} isEmpty={!components.data || components.data.items.length === 0} emptyTitle="Aucun composant" emptyDescription="Créez-en un ci-dessus." onRetry={components.reload}>
        <View style={{ gap: Spacing.two }}>
          {(components.data?.items ?? []).map((c) => (
            <GlassSurface key={c.id} depth={2}>
              <View style={styles.row}>
                <View>
                  <ThemedText type="smallBold">{c.displayName} ({c.uid})</ThemedText>
                  <ThemedText style={{ color: theme.textSecondary }}>{c.fields.map((f) => `${f.name}:${f.fieldType}`).join(', ') || 'aucun champ'}</ThemedText>
                </View>
                <Pressable accessibilityRole="button" onPress={() => void remove(c)} style={[styles.btn, { backgroundColor: theme.backgroundElement, borderRadius: Radius.pill }]}>
                  <ThemedText style={{ color: theme.text }}>Supprimer</ThemedText>
                </Pressable>
              </View>
            </GlassSurface>
          ))}
        </View>
      </AsyncSection>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  mb: { marginBottom: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  btn: { minHeight: 44, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  btnText: { color: '#ffffff', fontWeight: '600' },
});
