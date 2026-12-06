import { useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';

/** Bulle "+ Page" progressive : chemin + titre (lien public /s/<site> affich\u00e9). */
export function PageCreateBubble({ siteSlug, onCreated }: { siteSlug: string; onCreated: () => void }) {
  const theme = useTheme();
  const [path, setPath] = useState('/');
  const [title, setTitle] = useState('');
  const [intro, setIntro] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createPage = async () => {
    setError(null);
    try {
      await cmsAdmin.createPage(siteSlug, {
        slug: title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'page',
        path: path.trim() || '/',
        title: title.trim() || path,
        status: 'published',
        // Div principale « hero » (bandeau d'intro) si un texte est saisi.
        ...(intro.trim() ? { blocks: [{ type: 'hero', title: title.trim() || path, text: intro.trim() }] } : {}),
      });
      setPath('/');
      setTitle('');
      setIntro('');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cr\u00e9ation impossible.');
    }
  };

  return (
    <GlassSurface depth={2}>
      <ThemedText type="smallBold">+ Page</ThemedText>
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>Une page publique de votre site, avec son adresse web.</ThemedText>
      <TextInput
        placeholder="Adresse web (ex. / ou /blog/:slug)"
        value={path}
        onChangeText={setPath}
        autoCapitalize="none"
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      <TextInput
        placeholder="Titre de la page"
        value={title}
        onChangeText={setTitle}
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      <TextInput
        placeholder="Texte d'intro (div principale en haut de page, optionnel)"
        value={intro}
        onChangeText={setIntro}
        multiline
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => void createPage()}
        disabled={!title.trim()}
        style={[styles.tagButton, { backgroundColor: theme.accent, opacity: title.trim() ? 1 : 0.5 }]}>
        <ThemedText style={styles.tagText}>Cr\u00e9er la page</ThemedText>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
