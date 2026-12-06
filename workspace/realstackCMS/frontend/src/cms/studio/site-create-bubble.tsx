import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';

/** Bulle contextuelle de cr\u00e9ation progressive d'un site (2 champs max, jamais de formulaire monolithique). */
export function SiteCreateBubble({ onCreated, onClose }: { onCreated: () => void; onClose: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const createSite = async () => {
    setSaving(true);
    setError(null);
    try {
      const site = await cmsAdmin.createSite({ slug: slug.trim(), name: name.trim() });
      onCreated();
      onClose();
      router.push(`/studio/${site.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cr\u00e9ation impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassSurface>
      <ThemedText type="smallBold">Nouveau site (2 champs)</ThemedText>
      <TextInput
        placeholder="Nom du site"
        value={name}
        onChangeText={setName}
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      <TextInput
        placeholder="slug (ex. mon-site)"
        value={slug}
        onChangeText={setSlug}
        autoCapitalize="none"
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void createSite()}
          disabled={saving || !name.trim() || !slug.trim()}
          style={[styles.tagButton, { backgroundColor: theme.accent, opacity: name.trim() && slug.trim() ? 1 : 0.5 }]}>
          <ThemedText style={styles.tagText}>{saving ? 'Cr\u00e9ation\u2026' : 'Cr\u00e9er'}</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.tagButton, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={{ color: theme.text }}>Annuler</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.input,
    paddingHorizontal: Spacing.three,
    fontSize: 17,
  },
  row: { flexDirection: 'row', gap: Spacing.two },
  tagButton: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
