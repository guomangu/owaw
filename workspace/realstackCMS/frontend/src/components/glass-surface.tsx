import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Radius, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GlassSurfaceProps = PropsWithChildren<{
  style?: ViewStyle;
  /** Palier optique L1 (domaine) / L2 (fonctionnel) / L3 (atomique). */
  depth?: 1 | 2 | 3;
}>;

const PADDING_BY_DEPTH: Record<number, number> = { 1: Spacing.four, 2: Spacing.three, 3: Spacing.two + Spacing.one };

/**
 * Carte Strapi : surface pleine `neutral0`, filet `neutral200` d'1 px,
 * ombre discrète et coins de 4 px — posée sur le fond gris `neutral100`.
 */
export function GlassSurface({ children, style, depth = 1 }: GlassSurfaceProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.surface,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          padding: PADDING_BY_DEPTH[depth] ?? Spacing.three,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: Radius.card,
    borderWidth: 1,
    gap: Spacing.two,
    boxShadow: Shadows.card,
  },
});
