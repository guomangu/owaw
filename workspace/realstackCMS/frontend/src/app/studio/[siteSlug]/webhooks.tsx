import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, TextInput, View } from 'react-native';

import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsWebhooks, type Webhook } from '@/cms/api/cms-webhooks-client';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { styles } from '@/cms/studio/styles/webhooks-styles';

const ALL_EVENTS = ['document.*', 'schema.updated', 'domain.verified', 'expo.release.published', 'presence.changed', 'form.submitted'];

/** Atelier Webhooks — abonnements signés HMAC, test d'envoi, historique des livraisons. */
export default function WebhooksScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const hooks = useCmsQuery(useCallback((s: AbortSignal) => cmsWebhooks.list(slug, s), [slug]), `webhooks:${slug}`);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState('document.*');
  const [selected, setSelected] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<unknown[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const create = async () => {
    try {
      await cmsWebhooks.create(slug, { url: url.trim(), events: events.split(',').map((e) => e.trim()).filter(Boolean) });
      setMsg('Webhook créé (secret HMAC généré côté serveur).');
      setUrl('');
      hooks.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Création impossible (SSRF ? URL privée bloquée).');
    }
  };

  const showDeliveries = async (id: string) => {
    setSelected(id);
    const d = await cmsWebhooks.deliveries(slug, id);
    setDeliveries(d.items);
  };

  const item = (w: Webhook) => (
    <GlassSurface key={w.id} depth={2} style={styles.card}>
      <ThemedText type="smallBold">{w.url}</ThemedText>
      <ThemedText style={styles.msg}>{w.events.join(', ')} • {w.active ? 'actif' : 'inactif'}</ThemedText>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={() => void cmsWebhooks.test(slug, w.id).then(() => setMsg('Ping envoyé.'))}><ThemedText style={styles.link}>Tester</ThemedText></Pressable>
        <Pressable accessibilityRole="button" onPress={() => void showDeliveries(w.id)}><ThemedText style={styles.link}>Livraisons</ThemedText></Pressable>
        <Pressable accessibilityRole="button" onPress={() => void cmsWebhooks.remove(slug, w.id).then(hooks.reload)}><ThemedText style={styles.danger}>Supprimer</ThemedText></Pressable>
      </View>
    </GlassSurface>
  );

  return (
    <ScreenShell title={`Webhooks de /${slug}`}>
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Nouveau webhook</ThemedText>
        <TextInput style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]} value={url} onChangeText={setUrl} placeholder="https://…" placeholderTextColor={theme.textSecondary} autoCapitalize="none" />
        <TextInput style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]} value={events} onChangeText={setEvents} placeholder={ALL_EVENTS.join(',')} placeholderTextColor={theme.textSecondary} />
        <Pressable accessibilityRole="button" disabled={!url.trim()} onPress={() => void create()} style={[styles.button, { backgroundColor: theme.accent }]}>
          <ThemedText style={styles.buttonText}>Créer</ThemedText>
        </Pressable>
        {msg ? <ThemedText style={styles.msg}>{msg}</ThemedText> : null}
      </GlassSurface>
      <AsyncSection
        loading={hooks.loading}
        error={hooks.error}
        isEmpty={!hooks.data || hooks.data.items.length === 0}
        loadingLabel="Chargement…"
        emptyTitle="Aucun webhook"
        emptyDescription="Créez-en un ci-dessus."
        onRetry={hooks.reload}>
        {(hooks.data?.items ?? []).map(item)}
      </AsyncSection>
      {selected ? (
        <GlassSurface depth={2} style={styles.panel}>
          <ThemedText type="smallBold">Livraisons ({deliveries.length})</ThemedText>
          {deliveries.slice(0, 10).map((d) => {
            const dd = d as { id: string; status: string; attempts: number; lastError: string | null };
            return <ThemedText key={dd.id} style={styles.msg}>{dd.status} • {dd.attempts} essai(s) {dd.lastError ? `• ${dd.lastError}` : ''}</ThemedText>;
          })}
        </GlassSurface>
      ) : null}
    </ScreenShell>
  );
}
