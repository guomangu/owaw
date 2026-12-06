import '@/global.css';

import { Platform } from 'react-native';

/**
 * Design tokens inspirés du Design System Strapi v5 (@strapi/design-system) :
 * fond de page gris doux `neutral100`, surfaces blanches `neutral0` bordées
 * d'un filet `neutral200`, texte anthracite `neutral800`, primaire indigo
 * `primary600`, rayons sobres de 4 px et ombres discrètes.
 */
export const Colors = {
  light: {
    text: '#32324d',
    background: '#f6f6f9',
    backgroundElement: '#eaeaef',
    backgroundSelected: '#e9e8ff',
    textSecondary: '#666687',
    accent: '#4945ff',
    accentSoft: '#7b79ff',
    accentHover: '#271fe0',
    surface: '#ffffff',
    border: '#dcdce4',
    glass: '#ffffff',
    glassBorder: '#dcdce4',
    danger: '#d02b20',
    dangerSoft: '#fcecea',
    success: '#328048',
    successSoft: '#eafbe7',
    warning: '#d9822f',
    warningSoft: '#fdf4dc',
  },
  dark: {
    text: '#ffffff',
    background: '#212134',
    backgroundElement: '#32324d',
    backgroundSelected: '#4a4a6a',
    textSecondary: '#a5a5ba',
    accent: '#7b79ff',
    accentSoft: '#9b98ff',
    accentHover: '#a5a3ff',
    surface: '#32324d',
    border: '#4a4a6a',
    glass: '#32324d',
    glassBorder: '#4a4a6a',
    danger: '#ff9d94',
    dangerSoft: 'rgba(210, 43, 32, 0.25)',
    success: '#8fd6a9',
    successSoft: 'rgba(50, 128, 72, 0.30)',
    warning: '#f0b26b',
    warningSoft: 'rgba(217, 130, 47, 0.25)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  input: 4,
  tag: 9999,
  card: 4,
  pill: 4,
} as const;

/** Ombre de carte Strapi (élévation discrète sur fond `neutral100`). */
export const Shadows = {
  card: '0px 1px 4px rgba(33, 33, 52, 0.10)',
  cardHover: '0px 2px 8px rgba(33, 33, 52, 0.14)',
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 1080;
