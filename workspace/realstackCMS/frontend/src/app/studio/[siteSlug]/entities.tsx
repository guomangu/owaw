import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AsyncSection } from '@/components/async-section';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { confirmAction } from '@/cms/studio/confirm-action';
import { EntityCardEditor } from '@/cms/studio/entity-card-editor';
import { EntityCreateBubble } from '@/cms/studio/entity-create-bubble';
import { FieldAddBubble } from '@/cms/studio/field-add-bubble';
import type { CmsEntityType } from '@/cms/types';

/** Atelier 1 — Entités, champs & liens (cartes L2 + bulles progressives, <= 95 lignes). */
export default function EntitiesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const slug = useStudioSiteSlug();
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const { data, loading, error, reload } = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);

  const renameEntity = (entity: CmsEntityType) => {
    if (Platform.OS === 'web') {
      const name = window.prompt('Nouveau nom affiché', entity.displayName);
      if (name?.trim() && name.trim() !== entity.displayName) {
        void cmsAdmin.patchEntityType(slug, entity.uid, { displayName: name.trim() }).then(reload);
      }
      return;
    }
    Alert.prompt?.('Renommer', 'Nouveau nom affiché', (name) => {
      if (name?.trim()) void cmsAdmin.patchEntityType(slug, entity.uid, { displayName: name.trim() }).then(reload);
    }, 'plain-text', entity.displayName);
  };

  const removeEntity = (entity: CmsEntityType) =>
    confirmAction('Supprimer le type de fiche', `Supprimer le type de fiche « ${entity.displayName} » et ses champs ?`, () => {
      void cmsAdmin.deleteEntityType(slug, entity.uid).then(reload);
    });

  const removeField = (entity: CmsEntityType, fieldName: string) =>
    confirmAction('Supprimer le champ', `Supprimer le champ « ${fieldName} » de « ${entity.displayName} » ?`, () => {
      void cmsAdmin.deleteField(slug, entity.uid, fieldName).then(reload);
    });

  return (
    <ScrollView style={[styles.screen, { backgroundColor: theme.background }]} contentContainerStyle={[styles.container, { paddingTop: Platform.OS === 'web' ? 24 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four }]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>Types de fiches de /{slug}</ThemedText>
        <AsyncSection loading={loading} error={error} isEmpty={!data || data.items.length === 0} loadingLabel="Chargement des types de fiches…" emptyTitle="Aucun type de fiche" emptyDescription="Créez votre premier type de fiche ci-dessous." onRetry={reload}>
          {(data?.items ?? []).map((entity: CmsEntityType) => (
            <View key={entity.uid}>
              <EntityCardEditor siteSlug={slug} entity={entity} onAddField={() => setAddingFor(entity.uid)} onRename={renameEntity} onDelete={removeEntity} onDeleteField={(fieldName) => removeField(entity, fieldName)} />
              {addingFor === entity.uid ? (
                <FieldAddBubble siteSlug={slug} entity={entity} entities={data?.items ?? []} onDone={reload} onClose={() => setAddingFor(null)} />
              ) : null}
            </View>
          ))}
        </AsyncSection>
        <EntityCreateBubble siteSlug={slug} onCreated={reload} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  heading: { fontSize: 24, lineHeight: 32 },
});
