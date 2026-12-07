/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useContext } from 'react';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ThemeOverrideContext } from '@/hooks/theme-override-context';

export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'unspecified' ? 'light' : scheme;
  const override = useContext(ThemeOverrideContext);

  return (override ? { ...Colors[theme], ...override } : Colors[theme]) as typeof Colors.light;
}
