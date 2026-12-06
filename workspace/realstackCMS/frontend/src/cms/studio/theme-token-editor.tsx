import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';

/** Garde-fou WCAG AA : bloque #FFFFFF/#000000 purs et contraste < 4.5:1. */
export function assertWcagAA(hex: string, background: string): string | null {
  const normalized = hex.trim().toLowerCase();
  if (normalized === "#ffffff" || normalized === "#fff" || normalized === "#000000" || normalized === "#000") {
    return 'Les couleurs pures #FFFFFF/#000000 sont interdites (chromie douce).';
  }
  if (!/^#[0-9a-f]{6}$/.test(normalized)) return 'Format attendu : #RRGGBB.';
  const ratio = contrastRatio(normalized, background);
  if (ratio < 4.5) return `Contraste insuffisant (${ratio.toFixed(2)}:1 < 4.5:1).`;
  return null;
}

function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** \u00c9diteur des Design Tokens du site avec validation WCAG AA. */
export function ThemeTokenEditor({ siteSlug, onSaved }: { siteSlug: string; onSaved: () => void }) {
  const theme = useTheme();
  const [accent, setAccent] = useState('#4945ff');
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const save = async () => {
    const err = assertWcagAA(accent, theme.background);
    setError(err);
    if (err) return;
    try {
      await cmsAdmin.patchSite(siteSlug, { themeTokens: { accent } });
      setMsg('Accent enregistr\u00e9.');
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
  };

  return (
    <GlassSurface depth={2}>
      <ThemedText type="smallBold">Design tokens (garde-fou WCAG AA)</ThemedText>
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: accent, borderColor: theme.glassBorder }]} />
        <TextInput
          value={accent}
          onChangeText={(v) => {
            setAccent(v);
            setError(null);
          }}
          autoCapitalize="none"
          style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
          placeholderTextColor={theme.textSecondary}
        />
      </View>
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      {msg ? <ThemedText style={{ color: theme.success }}>{msg}</ThemedText> : null}
      <Pressable accessibilityRole="button" onPress={() => void save()} style={[styles.tagButton, { backgroundColor: theme.accent }]}>
        <ThemedText style={styles.tagText}>Enregistrer le th\u00e8me</ThemedText>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  swatch: { width: 48, height: 48, borderRadius: Radius.input, borderWidth: 1 },
  input: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
