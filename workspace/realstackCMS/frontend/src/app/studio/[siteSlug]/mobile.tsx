import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, TextInput, View, StyleSheet } from 'react-native';

import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsExpo, type ExpoApp, type ExpoRelease } from '@/cms/api/cms-expo-client';
import { ChoiceRow } from '@/cms/studio/choice-row';
import { ExpoReleasePanel } from '@/cms/studio/expo-release-panel';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { styles } from '@/cms/studio/styles/mobile-styles';

/** Console Expo — apps SDUI, canaux OTA, releases, rollback 1 clic, lien de preview. */
export default function MobileScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const apps = useCmsQuery(useCallback((s: AbortSignal) => cmsExpo.listApps(slug, s), [slug]), `expo:${slug}:apps`);
  const [selected, setSelected] = useState('');
  const [releases, setReleases] = useState<ExpoRelease[]>([]);
  const [newSlug, setNewSlug] = useState('');
  const [newName, setNewName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const selectApp = async (appSlug: string) => {
    setSelected(appSlug);
    const r = await cmsExpo.listReleases(slug, appSlug);
    setReleases(r.items);
  };

  const createApp = async () => {
    try {
      await cmsExpo.createApp(slug, { slug: newSlug.trim(), name: newName.trim() });
      setNewSlug('');
      setNewName('');
      apps.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Création impossible.');
    }
  };

  const appList = (apps.data?.items ?? []) as ExpoApp[];

  return (
    <ScreenShell title={`Application mobile Expo de /${slug}`}>
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Nouvelle app</ThemedText>
        <View style={styles.row}>
          <TextInput style={StyleSheet.flatten([styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }])} value={newSlug} onChangeText={setNewSlug} placeholder="mon-app" placeholderTextColor={theme.textSecondary} autoCapitalize="none" />
          <TextInput style={StyleSheet.flatten([styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }])} value={newName} onChangeText={setNewName} placeholder="Nom" placeholderTextColor={theme.textSecondary} />
          <Pressable accessibilityRole="button" disabled={!newSlug.trim()} onPress={() => void createApp()} style={StyleSheet.flatten([styles.button, { backgroundColor: theme.accent }])}>
            <ThemedText style={styles.buttonText}>Créer</ThemedText>
          </Pressable>
        </View>
      </GlassSurface>
      <ChoiceRow options={appList.map((a) => a.slug)} selected={selected} onSelect={(s) => void selectApp(s)} />
      {selected ? <ExpoReleasePanel siteSlug={slug} appSlug={selected} releases={releases} onChanged={() => selectApp(selected)} /> : null}
      <AsyncSection
        loading={apps.loading}
        error={apps.error}
        isEmpty={appList.length === 0}
        loadingLabel="Chargement des apps…"
        emptyTitle="Aucune app Expo"
        emptyDescription="Créez-en une ci-dessus."
        onRetry={apps.reload}>
        {null}
      </AsyncSection>
      {msg ? <ThemedText style={styles.msg}>{msg}</ThemedText> : null}
    </ScreenShell>
  );
}
