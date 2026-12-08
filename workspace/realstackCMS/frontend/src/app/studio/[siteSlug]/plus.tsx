import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { buildPlusGroups } from '@/cms/studio/plus-menu';

/** Écran « Plus » : réglages secondaires regroupés par intention, hors du menu principal (≤ 6 onglets, docs/14 §4). */
export default function PlusScreen() {
  const theme = useTheme();
  const router = useRouter();
  const slug = useStudioSiteSlug();

  return (
    <ScreenShell title={`Réglages de /${slug}`}>
      {buildPlusGroups(slug).map((group) => (
        <GlassSurface key={group.title} depth={2} style={styles.group}>
          <ThemedText type="smallBold" style={styles.groupTitle}>{group.title}</ThemedText>
          <ThemedText style={StyleSheet.flatten([styles.intent, { color: theme.textSecondary }])}>{group.intent}</ThemedText>
          {group.items.map((item) => (
            <Pressable
              key={item.route}
              accessibilityRole="button"
              onPress={() => router.push(item.route as never)}
              style={StyleSheet.flatten([styles.item, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }])}>
              <View style={styles.itemText}>
                <ThemedText type="smallBold">{item.label}</ThemedText>
                <ThemedText style={StyleSheet.flatten([styles.hint, { color: theme.textSecondary }])}>{item.hint}</ThemedText>
              </View>
              <ThemedText style={{ color: theme.accent }}>›</ThemedText>
            </Pressable>
          ))}
        </GlassSurface>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  group: { padding: Spacing.three, gap: Spacing.two },
  groupTitle: { fontSize: 17 },
  intent: { fontSize: 14, marginTop: -Spacing.one },
  item: {
    minHeight: 48,
    borderRadius: Radius.input,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  itemText: { flex: 1, gap: 2 },
  hint: { fontSize: 13 },
});
