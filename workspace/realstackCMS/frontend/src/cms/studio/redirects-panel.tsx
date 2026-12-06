import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import { ChoiceRow } from './choice-row';
import { confirmAction } from './confirm-action';
import { FormField } from './form-field';

const REDIRECT_STATUSES = ['301', '302', '307', '308', '410'] as const;
type RedirectItem = { id: string; sourcePath: string; targetPath: string; statusCode: number; isRegex: boolean };

/** Panneau Redirections (301/302/307/308/410) extrait de domains.tsx (SRP <= 95 lignes). */
export function RedirectsPanel({ siteSlug }: { siteSlug: string }) {
  const theme = useTheme();
  const redirects = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listRedirects(siteSlug, s), [siteSlug]), `redirects:${siteSlug}`);
  const [srcPath, setSrcPath] = useState('');
  const [dstPath, setDstPath] = useState('');
  const [status, setStatus] = useState<(typeof REDIRECT_STATUSES)[number]>('301');
  const [msg, setMsg] = useState<string | null>(null);
  const canCreate = Boolean(srcPath.trim() && dstPath.trim());

  const createRedirect = async () => {
    emitAgentEvent('create-redirect', 'pending', siteSlug);
    try {
      await cmsAdmin.createRedirect(siteSlug, { sourcePath: srcPath.trim(), targetPath: dstPath.trim(), statusCode: Number(status) });
      setMsg(`Redirection ${srcPath.trim()} → ${dstPath.trim()} ajoutée.`);
      setSrcPath('');
      setDstPath('');
      emitAgentEvent('create-redirect', 'success', siteSlug);
      redirects.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Ajout impossible.');
      emitAgentEvent('create-redirect', 'error', siteSlug);
    }
  };

  const removeRedirect = (r: RedirectItem) =>
    confirmAction('Supprimer la redirection', `Supprimer la redirection ${r.sourcePath} ?`, () => {
      void cmsAdmin.deleteRedirect(siteSlug, r.id).then(redirects.reload);
    });

  return (
    <>
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Ajouter une redirection</ThemedText>
        <FormField label="Ancienne adresse web" value={srcPath} onChangeText={setSrcPath} placeholder="Ex. /blog" />
        <FormField label="Nouvelle adresse de destination" value={dstPath} onChangeText={setDstPath} placeholder="Ex. /articles" />
        <ThemedText type="smallBold" style={styles.subLabel}>Type de redirection</ThemedText>
        <ChoiceRow options={[...REDIRECT_STATUSES]} selected={status} onSelect={(v) => setStatus(v as (typeof REDIRECT_STATUSES)[number])} />
        <Pressable accessibilityRole="button" disabled={!canCreate} onPress={() => void createRedirect()} {...agentProps('create-redirect', siteSlug)} style={[styles.button, { backgroundColor: theme.accent, opacity: canCreate ? 1 : 0.5 }]}>
          <ThemedText style={styles.buttonText}>Ajouter la redirection</ThemedText>
        </Pressable>
        {msg ? <ThemedText style={[styles.msg, { color: theme.textSecondary }]}>{msg}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection loading={redirects.loading} error={redirects.error} isEmpty={!redirects.data || redirects.data.items.length === 0} loadingLabel="Chargement des redirections…" emptyTitle="Aucune redirection" emptyDescription="Redirigez une ancienne adresse vers une nouvelle." onRetry={redirects.reload}>
        {((redirects.data?.items ?? []) as RedirectItem[]).map((r) => (
          <GlassSurface key={r.id} depth={2} style={styles.rowCard}>
            <ThemedText type="smallBold">{r.sourcePath} → {r.targetPath}</ThemedText>
            <View style={styles.row}>
              <ChoiceRow options={[...REDIRECT_STATUSES]} selected={String(r.statusCode)} onSelect={(v) => void cmsAdmin.patchRedirect(siteSlug, r.id, { statusCode: Number(v) }).then(redirects.reload)} />
              <Pressable accessibilityRole="button" onPress={() => removeRedirect(r)} style={styles.touchAction}>
                <ThemedText style={[styles.danger, { color: theme.danger }]}>Supprimer</ThemedText>
              </Pressable>
            </View>
          </GlassSurface>
        ))}
      </AsyncSection>
    </>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three, gap: Spacing.two },
  rowCard: { padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.three },
  subLabel: { fontSize: 14 },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  touchAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.two },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  danger: { fontWeight: '600' },
  msg: { fontSize: 13 },
});
