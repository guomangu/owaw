import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, StyleSheet, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ComponentBuilder } from '@/cms/studio/component-builder';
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
  const [editing, setEditing] = useState<CmsComponent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = async (component: { uid: string; displayName: string; category: string; fields: { name: string; label: string; fieldType: string; required: boolean }[] }) => {
    setError(null);
    try {
      const fields = component.fields.map((field, position) => ({ ...field, position, validationRules: {}, uiHints: {} }));
      if (editing) await cmsAdmin.patchComponent(slug, editing.uid, { ...component, fields });
      else await cmsAdmin.createComponent(slug, { ...component, fields });
      setEditing(null);
      components.reload();
    } catch (err) { setError(err instanceof Error ? err.message : 'Création impossible.'); }
  };

  const remove = async (c: CmsComponent) => {
    await cmsAdmin.deleteComponent(slug, c.uid);
    components.reload();
  };

  return (
    <ScreenShell title={`Composants — ${slug}`}>
      <GlassSurface depth={2}>
        <ThemedText type="smallBold">Nouveau composant</ThemedText>
        <ComponentBuilder key={editing?.uid ?? 'new-component'} initial={editing ? { uid: editing.uid, displayName: editing.displayName, category: editing.category, fields: editing.fields } : undefined} onSave={(component) => void create(component)} />
        {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection loading={components.loading} error={components.error} isEmpty={!components.data || components.data.items.length === 0} emptyTitle="Aucun composant" emptyDescription="Créez-en un ci-dessus." onRetry={components.reload}>
        <View style={{ gap: Spacing.two }}>
          {(components.data?.items ?? []).map((c) => (
            <GlassSurface key={c.id} depth={2}>
              <View style={styles.row}>
                <View>
                  <ThemedText type="smallBold">{c.displayName} ({c.uid})</ThemedText>
                  <ThemedText style={{ color: theme.textSecondary }}>{c.fields.map((f) => `${f.name}:${f.fieldType}`).join(', ') || 'aucun champ'}</ThemedText>
                  <Pressable onPress={() => setEditing(c)}><ThemedText>Modifier</ThemedText></Pressable>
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
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  btn: { minHeight: 44, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  btnText: { color: '#ffffff', fontWeight: '600' },
});
