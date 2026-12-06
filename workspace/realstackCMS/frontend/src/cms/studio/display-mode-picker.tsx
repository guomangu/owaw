import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const DISPLAY_MODES = ['grid', 'list', 'map', 'kanban', 'table'] as const;
export type StudioDisplayMode = (typeof DISPLAY_MODES)[number];

/** S\u00e9lecteur de mode d'affichage (Grille, Liste, Carte PostGIS, Kanban, Tableau). */
export function DisplayModePicker({ mode, onChange }: { mode: StudioDisplayMode; onChange: (m: StudioDisplayMode) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.rowWrap}>
      {DISPLAY_MODES.map((m) => (
        <Pressable
          key={m}
          accessibilityRole="button"
          onPress={() => onChange(m)}
          style={[styles.choice, { backgroundColor: mode === m ? theme.backgroundSelected : theme.backgroundElement }]}>
          <ThemedText>{m}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  choice: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
});
