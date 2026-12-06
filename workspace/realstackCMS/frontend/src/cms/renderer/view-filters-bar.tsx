import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CmsView } from '../types';

/** Barre de filtres expos\u00e9s d'une vue, rendue en tags bascule (48 px mini). */
export function ViewFiltersBar({
  view,
  values,
  onChange,
}: {
  view: CmsView;
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const theme = useTheme();
  if (view.exposedFilters.length === 0) return null;
  return (
    <View style={styles.row}>
      {view.exposedFilters.map((filter) => {
        const active = Boolean(values[filter.field]);
        return (
          <Pressable
            key={filter.field}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              const next = { ...values };
              if (active) delete next[filter.field];
              else next[filter.field] = filter.type === 'boolean' ? true : { $notNull: true };
              onChange(next);
            }}
            style={[
              styles.tag,
              {
                backgroundColor: active ? theme.backgroundSelected : theme.backgroundElement,
                borderColor: theme.glassBorder,
              },
            ]}>
            <ThemedText style={styles.tagText}>{filter.label ?? filter.field}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  tagText: { fontSize: 17, fontWeight: '600' },
});
