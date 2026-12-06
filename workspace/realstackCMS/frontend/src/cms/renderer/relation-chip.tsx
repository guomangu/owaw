import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Puce relation cliquable (repli automatique au-del\u00e0 du niveau 3 de cartes). */
export function RelationChip({ label, targetPath, icon = '🔗' }: { label: string; targetPath: string; icon?: string }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(targetPath)}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder },
        pressed && styles.pressed,
      ]}>
      <ThemedText>{icon}</ThemedText>
      <ThemedText style={styles.label} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: { fontSize: 17, fontWeight: '600' },
  pressed: { opacity: 0.78 },
});
