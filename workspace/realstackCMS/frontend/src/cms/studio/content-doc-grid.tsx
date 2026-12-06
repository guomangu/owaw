import { Pressable, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import type { CmsCardTemplate, CmsDocument } from '@/cms/types';
import type { useTheme } from '@/hooks/use-theme';
import { RecursiveCard } from '@/cms/renderer/recursive-card';
import type { StudioDisplayMode } from '@/cms/studio/display-mode-picker';
import { cmsContent } from '@/cms/api/cms-content-client';
import { confirmAction } from '@/cms/studio/confirm-action';
import { agentProps } from '@/lib/agent-props';
import { styles } from '@/cms/studio/styles/content-entity-styles';

type DocsQuery = { data: { items: CmsDocument[] } | null; loading: boolean; error: string | null; reload: () => void };

/** Grille/liste des documents de l'atelier Contenus (<= 80 lignes, confirmation unifiée). */
export function ContentDocGrid({
  docs,
  mode,
  template,
  templatesByUid,
  slug,
  theme,
  onOpenDoc,
}: {
  docs: DocsQuery;
  mode: StudioDisplayMode;
  template: CmsCardTemplate | undefined;
  templatesByUid: Map<string, CmsCardTemplate>;
  slug: string;
  theme: ReturnType<typeof useTheme>;
  onOpenDoc: (doc: CmsDocument) => void;
}) {
  const removeDoc = (doc: CmsDocument) =>
    confirmAction('Supprimer le document', `Supprimer le document « ${doc.slug ?? doc.id.slice(0, 8)} » ?`, () => {
      void cmsContent.remove(slug, doc.entityUid, doc.id).then(docs.reload);
    });

  return (
    <AsyncSection
      loading={docs.loading}
      error={docs.error}
      isEmpty={!docs.data || docs.data.items.length === 0}
      loadingLabel="Chargement des documents…"
      emptyTitle="Aucun document"
      emptyDescription="Créez-en un avec le bouton + Nouvelle fiche ci-dessus."
      onRetry={docs.reload}>
      <View style={mode === 'grid' ? styles.grid : styles.list}>
        {(docs.data?.items ?? []).map((doc: CmsDocument) => (
          <View key={doc.id}>
            <Pressable onPress={() => onOpenDoc(doc)} accessibilityRole="button" {...agentProps('open-document', doc.id)}>
              {template ? (
                <RecursiveCard doc={doc} template={template} templatesByUid={templatesByUid} depth={2} siteSlug={slug} />
              ) : (
                <GlassSurface depth={2}>
                  <ThemedText type="smallBold">{doc.slug ?? doc.id.slice(0, 8)}</ThemedText>
                  <ThemedText style={{ color: theme.textSecondary }}>{JSON.stringify(doc.data).slice(0, 120)}</ThemedText>
                </GlassSurface>
              )}
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => removeDoc(doc)} style={styles.deleteDoc}>
              <ThemedText style={{ color: theme.danger, fontWeight: '600', fontSize: 13 }}>Supprimer</ThemedText>
            </Pressable>
          </View>
        ))}
      </View>
    </AsyncSection>
  );
}
