import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, TextInput, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsContent } from '@/cms/api/cms-content-client';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { styles } from '@/cms/studio/styles/releases-styles';
import type { CmsRelease } from '@/cms/types';

const STATUS_LABEL: Record<string, string> = { draft: 'Brouillon', scheduled: 'Planifiée', published: 'Publiée', rolled_back: 'Annulée' };

/** Atelier Releases (D11) : publication atomique groupée multi-documents + preview + rollback. */
export default function ReleasesScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const releases = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listReleases(slug, s), [slug]), `releases:${slug}`);
  const docs = useCmsQuery(useCallback((s: AbortSignal) => cmsContent.list(slug, 'article', { status: 'all', limit: 50 }, s).catch(() => ({ items: [] as never[] })), [slug]), `releases-docs:${slug}`);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const detail = useCmsQuery(
    useCallback((s: AbortSignal) => (selected ? cmsAdmin.getRelease(slug, selected, s) : Promise.resolve(null)), [slug, selected]),
    `release:${slug}:${selected ?? 'none'}`
  );
  const [msg, setMsg] = useState<string | null>(null);

  const create = async () => {
    if (!name.trim()) return;
    await cmsAdmin.createRelease(slug, { name: name.trim() });
    setName('');
    releases.reload();
  };
  const act = async (fn: () => Promise<unknown>, label: string) => {
    try { await fn(); setMsg(`${label} OK`); releases.reload(); detail.reload(); }
    catch (err) { setMsg(err instanceof Error ? err.message : `${label} en échec`); }
  };

  return (
    <ScreenShell title={`Releases — ${slug}`}>
      <GlassSurface depth={2}>
        <View style={styles.row}>
          <TextInput value={name} onChangeText={setName} placeholder="Nom de la release" placeholderTextColor={theme.textSecondary} style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]} />
          <Pressable accessibilityRole="button" onPress={() => void create()} style={[styles.btn, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
            <ThemedText style={styles.btnText}>Créer</ThemedText>
          </Pressable>
        </View>
        {msg ? <ThemedText style={{ color: theme.textSecondary }}>{msg}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection loading={releases.loading} error={releases.error} isEmpty={!releases.data || releases.data.items.length === 0} emptyTitle="Aucune release" emptyDescription="Créez-en une ci-dessus." onRetry={releases.reload}>
        <View style={{ gap: Spacing.two }}>
          {(releases.data?.items ?? []).map((r: CmsRelease) => (
            <GlassSurface key={r.id} depth={2}>
              <Pressable accessibilityRole="button" onPress={() => setSelected(r.id === selected ? null : r.id)}>
                <ThemedText type="smallBold">{r.name} — {STATUS_LABEL[r.status] ?? r.status}</ThemedText>
                {r.scheduledAt ? <ThemedText style={{ color: theme.textSecondary }}>planifiée le {r.scheduledAt}</ThemedText> : null}
              </Pressable>
              {selected === r.id ? (
                <View style={{ gap: Spacing.two, marginTop: Spacing.two }}>
                  <View style={styles.row}>
                    {(docs.data?.items ?? []).map((d) => (
                      <Pressable key={d.id} accessibilityRole="button" onPress={() => void act(() => cmsAdmin.addReleaseItem(slug, r.id, { docRowId: d.id, entityUid: 'article' }), 'Ajout')} style={[styles.chip, { borderColor: theme.glassBorder, borderRadius: Radius.input }]}>
                        <ThemedText style={{ color: theme.text }}>+ {d.slug ?? d.id.slice(0, 8)}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <ThemedText style={{ color: theme.textSecondary }}>{(detail.data?.items ?? []).length} document(s) dans la release</ThemedText>
                  <View style={styles.row}>
                    <Pressable accessibilityRole="button" onPress={() => void act(() => cmsAdmin.publishRelease(slug, r.id), 'Publication')} style={[styles.btn, { backgroundColor: theme.accent, borderRadius: Radius.pill }]}>
                      <ThemedText style={styles.btnText}>Publier</ThemedText>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => void act(() => cmsAdmin.rollbackRelease(slug, r.id), 'Rollback')} style={[styles.btn, { backgroundColor: theme.backgroundElement, borderRadius: Radius.pill }]}>
                      <ThemedText style={{ color: theme.text }}>Rollback</ThemedText>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => void act(() => cmsAdmin.scheduleRelease(slug, r.id, new Date(Date.now() + 3_600_000).toISOString()), 'Planification')} style={[styles.btn, { backgroundColor: theme.backgroundElement, borderRadius: Radius.pill }]}>
                      <ThemedText style={{ color: theme.text }}>+1h</ThemedText>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => void act(() => cmsAdmin.deleteRelease(slug, r.id), 'Suppression')} style={[styles.btn, { backgroundColor: theme.backgroundElement, borderRadius: Radius.pill }]}>
                      <ThemedText style={{ color: theme.danger }}>Supprimer</ThemedText>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </GlassSurface>
          ))}
        </View>
      </AsyncSection>
    </ScreenShell>
  );
}


