import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, StyleSheet, View } from 'react-native';

import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsDomains, type SiteDomain } from '@/cms/api/cms-domains-client';
import { ChoiceRow } from '@/cms/studio/choice-row';
import { confirmAction } from '@/cms/studio/confirm-action';
import { FormField } from '@/cms/studio/form-field';
import { RedirectsPanel } from '@/cms/studio/redirects-panel';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';

const ROLE_LABELS = { alias: 'Secondaire (alias)', primary: 'Domaine principal' } as const;

/** Atelier Domaines — domaines personnalisés, vérification DNS 1 clic, primaire, redirections. */
export default function DomainsScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const domains = useCmsQuery(useCallback((s: AbortSignal) => cmsDomains.list(slug, s), [slug]), `domains:${slug}`);
  const [hostname, setHostname] = useState('');
  const [role, setRole] = useState<'primary' | 'alias'>('alias');
  const [msg, setMsg] = useState<string | null>(null);

  const create = async () => {
    emitAgentEvent('create-domain', 'pending', slug);
    try {
      await cmsDomains.create(slug, { hostname: hostname.trim().toLowerCase(), role });
      setMsg(`Domaine ${hostname.trim()} ajouté (vérifiez le DNS puis cliquez « Vérifier »).`);
      setHostname('');
      emitAgentEvent('create-domain', 'success', slug);
      domains.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Ajout impossible.');
      emitAgentEvent('create-domain', 'error', slug);
    }
  };

  const removeDomain = (d: SiteDomain) =>
    confirmAction('Supprimer le domaine', `Retirer ${d.hostname} de ce site ?`, () => {
      void cmsDomains.remove(slug, d.id).then(domains.reload);
    });

  return (
    <ScreenShell title={`Domaines de /${slug}`}>
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Ajouter un domaine</ThemedText>
        <FormField label="Nom de domaine" hint="Sans https:// ni barre finale." value={hostname} onChangeText={setHostname} placeholder="Ex. blog.monsite.fr" />
        <ThemedText type="smallBold" style={styles.subLabel}>Rôle du domaine</ThemedText>
        <ChoiceRow options={[ROLE_LABELS.alias, ROLE_LABELS.primary]} selected={ROLE_LABELS[role]} onSelect={(lbl) => setRole(lbl === ROLE_LABELS.primary ? 'primary' : 'alias')} />
        <Pressable accessibilityRole="button" disabled={!hostname.trim()} onPress={() => void create()} {...agentProps('create-domain', slug)} style={StyleSheet.flatten([styles.button, { backgroundColor: theme.accent, opacity: hostname.trim() ? 1 : 0.5 }])}>
          <ThemedText style={styles.buttonText}>Ajouter le domaine</ThemedText>
        </Pressable>
        {msg ? <ThemedText style={StyleSheet.flatten([styles.msg, { color: theme.textSecondary }])}>{msg}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection loading={domains.loading} error={domains.error} isEmpty={!domains.data || domains.data.items.length === 0} loadingLabel="Chargement des domaines…" emptyTitle="Aucun domaine" emptyDescription="Le domaine par défaut du site reste utilisé." onRetry={domains.reload}>
        {(domains.data?.items ?? []).map((d: SiteDomain) => (
          <GlassSurface key={d.id} depth={2} style={styles.rowCard}>
            <ThemedText type="smallBold">{d.hostname} {d.role === 'primary' ? '★ Principal' : ''}</ThemedText>
            <ThemedText style={StyleSheet.flatten([styles.msg, { color: theme.textSecondary }])}>DNS : {d.dnsStatus} {d.verifiedAt ? `• vérifié ${d.verifiedAt.slice(0, 10)}` : ''} • Certificat HTTPS automatique</ThemedText>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => void cmsDomains.verify(slug, d.id).then(domains.reload)} style={styles.touchAction}><ThemedText style={{ color: theme.accent, fontWeight: '600' }}>Vérifier le DNS</ThemedText></Pressable>
              {d.role !== 'primary' ? (
                <Pressable accessibilityRole="button" onPress={() => void cmsDomains.setPrimary(slug, d.id).then(domains.reload)} style={styles.touchAction}><ThemedText style={{ color: theme.accent, fontWeight: '600' }}>Définir principal</ThemedText></Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => removeDomain(d)} style={styles.touchAction}><ThemedText style={{ color: theme.danger, fontWeight: '600' }}>Supprimer</ThemedText></Pressable>
            </View>
          </GlassSurface>
        ))}
      </AsyncSection>
      <RedirectsPanel siteSlug={slug} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three, gap: Spacing.two },
  rowCard: { padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  subLabel: { fontSize: 14 },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  touchAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.two },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  msg: { fontSize: 13 },
});
