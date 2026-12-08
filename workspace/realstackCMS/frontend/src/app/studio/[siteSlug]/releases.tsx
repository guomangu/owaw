import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { View } from 'react-native';
import { StudioBtn } from '@/cms/studio/studio-btn';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { FormField } from '@/cms/studio/form-field';
import { ReleaseContentPicker } from '@/cms/studio/release-content-picker';
import { styles } from '@/cms/studio/styles/releases-styles';
import type { CmsRelease, CmsReleaseItem } from '@/cms/types';

const STATUS_LABEL: Record<string, string> = { draft: 'Brouillon', scheduled: 'Planifiée', published: 'Publiée', rolled_back: 'Annulée' };

/** Atelier Versions (D11) : publication atomique groupée multi-documents + preview + rollback. */
export default function VersionsScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const releases = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listReleases(slug, s), [slug]), `releases:${slug}`);
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const detail = useCmsQuery(
    useCallback((s: AbortSignal) => (selected ? cmsAdmin.getRelease(slug, selected, s) : Promise.resolve(null)), [slug, selected]),
    `release:${slug}:${selected ?? 'none'}`
  );
  const [msg, setMsg] = useState<string | null>(null);
  const releaseItems=detail.data?.items??[],seen=new Set<string>(),conflicts=releaseItems.filter(item=>{const row=item as CmsReleaseItem&{pageId?:string};const key=row.pageId?`page:${row.pageId}`:`${row.entityUid}:${row.docRowId}`;if(seen.has(key))return true;seen.add(key);return false;});

  const create = async () => {
    if (!name.trim()) return;
    await act(async () => { await cmsAdmin.createRelease(slug, { name: name.trim() }); setName(''); }, 'Création');
  };
  const act = async (fn: () => Promise<unknown>, label: string) => {
    try { await fn(); setMsg(`${label} OK`); releases.reload(); detail.reload(); }
    catch (err) { setMsg(err instanceof Error ? err.message : `${label} en échec`); }
  };

  return (
    <ScreenShell title={`Versions — ${slug}`}>
      <GlassSurface depth={2}>
        <View style={styles.row}>
          <FormField label="Nom de la release" value={name} onChangeText={setName} />
          <StudioBtn variant="primary" onPress={() => void create()}>
            <ThemedText style={{ color: '#fff' }}>Créer</ThemedText>
          </StudioBtn>
        </View>
        {msg ? <ThemedText accessibilityRole={msg.includes('échec') || msg.includes('impossible') ? 'alert' : undefined} style={{ color: theme.textSecondary }}>{msg}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection loading={releases.loading} error={releases.error} isEmpty={!releases.data || releases.data.items.length === 0} emptyTitle="Aucune release" emptyDescription="Créez-en une ci-dessus." onRetry={releases.reload}>
        <View style={{ gap: Spacing.two }}>
          {(releases.data?.items ?? []).map((r: CmsRelease) => (
            <GlassSurface key={r.id} depth={2}>
              <StudioBtn onPress={() => setSelected(r.id === selected ? null : r.id)}>
                <ThemedText type="smallBold">{r.name} — {STATUS_LABEL[r.status] ?? r.status}</ThemedText>
                {r.scheduledAt ? <ThemedText style={{ color: theme.textSecondary }}>planifiée le {r.scheduledAt}</ThemedText> : null}
              </StudioBtn>
              {selected === r.id ? (
                <View style={{ gap: Spacing.two, marginTop: Spacing.two }}>
                  <ReleaseContentPicker siteSlug={slug} releaseId={r.id} onAdd={(body) => void act(() => cmsAdmin.addReleaseItem(slug, r.id, body), 'Ajout')} />
                  <ThemedText style={{ color: theme.textSecondary }}>{(detail.data?.items ?? []).length} document(s) dans la release</ThemedText>
                  {conflicts.length?<ThemedText accessibilityRole="alert">Conflit : {conflicts.length} élément(s) sont ajoutés plusieurs fois.</ThemedText>:null}
                  <View style={styles.row}>
                    <StudioBtn variant="primary" disabled={detail.loading||releaseItems.length===0||conflicts.length>0} onPress={() => void act(() => cmsAdmin.publishRelease(slug, r.id), 'Publication')}>
                      <ThemedText style={{ color: '#fff' }}>Publier la release</ThemedText>
                    </StudioBtn>
                    <StudioBtn onPress={() => void act(() => cmsAdmin.rollbackRelease(slug, r.id), 'Rollback')}>
                      <ThemedText style={{ color: theme.text }}>Rollback</ThemedText>
                    </StudioBtn>
                    <StudioBtn onPress={() => void act(() => cmsAdmin.scheduleRelease(slug, r.id, new Date(Date.now() + 3_600_000).toISOString()), 'Planification')}>
                      <ThemedText style={{ color: theme.text }}>+1h</ThemedText>
                    </StudioBtn>
                    <StudioBtn onPress={() => void act(() => cmsAdmin.deleteRelease(slug, r.id), 'Suppression')}>
                      <ThemedText style={{ color: theme.danger }}>Supprimer</ThemedText>
                    </StudioBtn>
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


