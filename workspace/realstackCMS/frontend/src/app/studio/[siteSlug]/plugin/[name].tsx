import { createElement } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AsyncSection } from '@/components/async-section';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { resolvePluginComponent, usePluginSlots } from '@/cms/studio/plugin-slots';

/** Écran dynamique d'un onglet de plugin (D15) : /studio/[siteSlug]/plugin/[name]. */
export default function PluginSlotScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ siteSlug: string; name: string }>();
  const slug = useStudioSiteSlug();
  const name = String(params.name);
  const manifest = usePluginSlots();
  const slot = (manifest.data?.slots ?? []).find((s) => s.area === 'tab' && s.name === name) ?? null;
  const Component = resolvePluginComponent(slot?.component);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: Platform.OS === 'web' ? 24 : insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.four, paddingHorizontal: Spacing.three, gap: Spacing.two }}>
      <ThemedText type="subtitle">{slot?.label ?? name}</ThemedText>
      <AsyncSection loading={manifest.loading} error={manifest.error} isEmpty={!slot} loadingLabel="Chargement…" emptyTitle="Slot introuvable" emptyDescription={`Aucun onglet de plugin nommé « ${name} » n'est déclaré (ENABLED_PLUGINS).`} onRetry={manifest.reload}>
        <View>{Component ? createElement(Component, { siteSlug: slug }) : <ThemedText>Composant inconnu : {slot?.component ?? '?'}</ThemedText>}</View>
      </AsyncSection>
    </ScrollView>
  );
}
