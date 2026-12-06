import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEPS = [
  { n: 1, tab: 'entities', label: 'Types de fiches', hint: 'Définissez la structure de vos données (ex. un produit, un article).' },
  { n: 2, tab: 'views', label: 'Listes intelligentes', hint: 'Filtrez et triez vos fiches sans écrire de code.' },
  { n: 3, tab: 'cards', label: 'Cartes', hint: 'Choisissez quoi afficher sur chaque carte.' },
  { n: 4, tab: 'pages', label: 'Pages', hint: 'Assemblez vos listes dans des pages avec leur adresse web.' },
  { n: 5, tab: 'media', label: 'Médias', hint: 'Ajoutez vos images et fichiers.' },
] as const;

/** Guide « Par où commencer ? » : micro-étapes chronologiques (docs/14 §1 et §4, effet Zeigarnik). */
export function StartGuide({ slug }: { slug: string }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <GlassSurface depth={2} style={styles.card}>
      <ThemedText type="smallBold" style={styles.title}>Par où commencer ?</ThemedText>
      <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>5 étapes, dans l’ordre. Chaque étape fonctionne seule, mais suivre l’ordre va plus vite.</ThemedText>
      {STEPS.map((step) => (
        <Pressable
          key={step.n}
          accessibilityRole="button"
          onPress={() => router.push(`/studio/${slug}/${step.tab}` as never)}
          style={[styles.step, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }]}>
          <View style={[styles.badge, { backgroundColor: theme.accent }]}>
            <ThemedText style={styles.badgeText}>{step.n}</ThemedText>
          </View>
          <View style={styles.stepText}>
            <ThemedText type="smallBold">{step.label}</ThemedText>
            <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>{step.hint}</ThemedText>
          </View>
        </Pressable>
      ))}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two },
  title: { fontSize: 17 },
  hint: { fontSize: 14, marginTop: -Spacing.one },
  step: {
    minHeight: 48,
    borderRadius: Radius.input,
    borderWidth: 1,
    padding: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  badge: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#ffffff', fontWeight: '700' },
  stepText: { flex: 1, gap: 2 },
});
