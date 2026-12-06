import { Platform, Pressable, View } from 'react-native';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { useRouter } from 'expo-router';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usePluginSlots, tabSlots } from '@/cms/studio/plugin-slots';

/** Atelier Extensions (D15) : plugins actifs, onglets Studio, outils MCP, workers. */
export default function PluginsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const slug = useStudioSiteSlug();
  const manifest = usePluginSlots();
  const tabs = tabSlots(manifest.data ?? null);

  return <ScreenShell title="Extensions (plugins)">      <AsyncSection loading={manifest.loading} error={manifest.error} isEmpty={(manifest.data?.items ?? []).length === 0} loadingLabel="Chargement…" emptyTitle="Aucun plugin actif" emptyDescription="Activez-les via ENABLED_PLUGINS (ex. forms, path:./examples/…)." onRetry={manifest.reload}>
        <View style={{ gap: Spacing.two }}>
          {(manifest.data?.items ?? []).map((p) => (
            <GlassSurface key={p.name} depth={2}>
              <ThemedText type="smallBold">{p.name}</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>v{p.version}</ThemedText>
            </GlassSurface>
          ))}
          {tabs.map((slot) => (
            <Pressable key={slot.name} accessibilityRole="button" onPress={() => router.push(`/studio/${slug}/plugin/${slot.name}`)} style={{ backgroundColor: theme.backgroundElement, borderRadius: 12, padding: Spacing.two }}>
              <ThemedText type="smallBold">Onglet : {slot.label}</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>plugin {slot.plugin} — composant {slot.component ?? '?'}</ThemedText>
            </Pressable>
          ))}
          {(manifest.data?.mcpTools ?? []).map((t) => (
            <GlassSurface key={t.name} depth={1}>
              <ThemedText style={{ fontFamily: Platform.OS === 'web' ? 'monospace' : undefined }}>MCP {t.name}</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>{t.description}</ThemedText>
            </GlassSurface>
          ))}
          {(manifest.data?.workers ?? []).map((w) => (
            <GlassSurface key={`${w.plugin}:${w.queue}:${w.name}`} depth={1}>
              <ThemedText style={{ fontFamily: Platform.OS === 'web' ? 'monospace' : undefined }}>worker {w.queue}/{w.name}</ThemedText>
              <ThemedText style={{ color: theme.textSecondary }}>plugin {w.plugin}</ThemedText>
            </GlassSurface>
          ))}
        </View>
      </AsyncSection>
    
    </ScreenShell>;
}
