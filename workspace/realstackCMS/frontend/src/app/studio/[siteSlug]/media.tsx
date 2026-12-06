import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsMedia, type CmsMediaItem } from '@/cms/api/cms-media-client';
import { MediaCard } from '@/cms/studio/media-card';
import { MediaDetailModal } from '@/cms/studio/media-detail-modal';
import { MediaLibraryToolbar } from '@/cms/studio/media-library-toolbar';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import type { CmsEntityType } from '@/cms/types';

/** Atelier Médias (DAM) : upload, point focal et passerelle claire vers l'atelier Contenus. */
export default function MediaScreen() {
  const theme = useTheme();
  const router = useRouter();
  const slug = useStudioSiteSlug();
  const media = useCmsQuery(useCallback((s: AbortSignal) => cmsMedia.list(slug, s, 100), [slug]), `media:${slug}`);
  const entities = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listEntityTypes(slug, s), [slug]), `admin:${slug}:entities`);
  const [focalMode, setFocalMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]); const [detail, setDetail] = useState<CmsMediaItem | null>(null);
  const [filters, setFilters] = useState({ query: '', kind: 'Tous', folder: '', sort: 'Nom' });
  const entityList = (entities.data?.items ?? []) as CmsEntityType[];

  const pick = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    emitAgentEvent('upload-media', 'pending', slug);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,application/pdf';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void cmsMedia.upload(slug, file, file.name).then(() => {
        emitAgentEvent('upload-media', 'success', slug);
        media.reload();
      });
    };
    input.click();
  };

  return (
    <ScreenShell title={`Médias de /${slug}`}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" onPress={pick} {...agentProps('upload-media', slug)} style={[styles.button, { backgroundColor: theme.accent }]}>
          <ThemedText style={styles.buttonText}>Importer un fichier</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setFocalMode((v) => !v)}
          {...agentProps('toggle-focal-mode', slug, focalMode)}
          style={[styles.button, styles.toggle, { borderColor: theme.glassBorder, backgroundColor: focalMode ? theme.backgroundSelected : 'transparent' }]}>
          <ThemedText style={{ color: theme.text }}>{focalMode ? '🎯 Point focal : actif' : 'Définir le point focal'}</ThemedText>
        </Pressable>
      </View>
      <MediaLibraryToolbar siteSlug={slug} selected={selected} onFilter={(query, kind, folder, sort) => setFilters({ query, kind, folder, sort })} onBulkDone={() => { setSelected([]); media.reload(); }} />
      {entityList.length > 0 ? (
        <GlassSurface depth={2} style={styles.bridge}>
          <ThemedText type="smallBold">Accès rapide aux fiches de contenu</ThemedText>
          <View style={styles.chips}>
            {entityList.map((e) => (
              <Pressable key={e.uid} accessibilityRole="link" onPress={() => router.push(`/studio/${slug}/content/${e.uid}`)} {...agentProps('open-entity-content', e.uid)} style={[styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }]}>
                <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>Gérer « {e.displayName} » ›</ThemedText>
              </Pressable>
            ))}
          </View>
        </GlassSurface>
      ) : null}
      <AsyncSection loading={media.loading} error={media.error} isEmpty={!media.data || media.data.items.length === 0} loadingLabel="Chargement des médias…" emptyTitle="Aucun média" emptyDescription="Importez une image ou un PDF pour l’utiliser dans vos fiches." onRetry={media.reload}>
        <View style={styles.grid}>
          {[...(media.data?.items ?? [])].filter((item) => item.filename.toLowerCase().includes(filters.query.toLowerCase()) && (filters.kind === 'Tous' || (filters.kind === 'Images' ? item.mimeType.startsWith('image/') : !item.mimeType.startsWith('image/'))) && (!filters.folder || item.folderId === filters.folder)).sort((a, b) => filters.sort === 'Nom' ? a.filename.localeCompare(b.filename) : b.id.localeCompare(a.id)).map((item: CmsMediaItem) => (
            <MediaCard key={item.id} siteSlug={slug} item={item} focalMode={focalMode} selected={selected.includes(item.id)} onToggle={() => setSelected((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])} onDetails={() => setDetail(item)} onChanged={media.reload} />
          ))}
        </View>
      </AsyncSection>
      <MediaDetailModal key={detail?.id ?? 'closed'} siteSlug={slug} item={detail} onClose={() => setDetail(null)} onSaved={media.reload} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  toggle: { borderWidth: 1 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  bridge: { padding: Spacing.three, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
});
