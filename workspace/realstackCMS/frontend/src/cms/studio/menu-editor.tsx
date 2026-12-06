import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';

export interface NavItem {
  label: string;
  path: string;
}

function toNavItems(raw: unknown): NavItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .map((v) => ({ label: String(v.label ?? ''), path: String(v.path ?? '') }))
    .filter((v) => v.label && v.path);
}

/**
 * Éditeur du menu du site (site.navigation) : liste d'entrées libellé + chemin,
 * ajout / suppression, sauvegarde via PATCH /admin/sites/:slug (template de menu).
 */
export function MenuEditor({ siteSlug, navigation, onSaved }: { siteSlug: string; navigation: unknown; onSaved: () => void }) {
  const theme = useTheme();
  const [items, setItems] = useState<NavItem[]>(() => toNavItems(navigation));
  const [label, setLabel] = useState('');
  const [path, setPath] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (next: NavItem[]) => {
    setSaving(true);
    setError(null);
    try {
      await cmsAdmin.patchSite(siteSlug, { navigation: next });
      setItems(next);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  };

  const add = () => {
    const p = path.trim().startsWith('/') ? path.trim() : `/${path.trim()}`;
    if (!label.trim() || !p) return;
    void save([...items, { label: label.trim(), path: p }]);
    setLabel('');
    setPath('');
  };

  return (
    <GlassSurface depth={2}>
      <ThemedText type="smallBold">Menu du site</ThemedText>
      <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>
        Les liens du menu affiché sur chaque page publique (/s/{siteSlug}…).
      </ThemedText>
      {items.map((item, i) => (
        <View key={`${item.path}-${i}`} style={[styles.row, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }]}>
          <ThemedText style={styles.rowText}>
            {item.label} — <ThemedText style={{ color: theme.textSecondary }}>{item.path}</ThemedText>
          </ThemedText>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => void save(items.filter((_, idx) => idx !== i))} disabled={saving}>
            <ThemedText style={{ color: theme.danger, fontWeight: '700' }}>✕</ThemedText>
          </Pressable>
        </View>
      ))}
      <TextInput
        placeholder="Libellé (ex. Accueil)"
        value={label}
        onChangeText={setLabel}
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      <TextInput
        placeholder="Chemin (ex. / ou /articles)"
        value={path}
        onChangeText={setPath}
        autoCapitalize="none"
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder }]}
        placeholderTextColor={theme.textSecondary}
      />
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
      <Pressable
        accessibilityRole="button"
        onPress={add}
        disabled={!label.trim() || !path.trim() || saving}
        style={[styles.button, { backgroundColor: theme.accent, opacity: label.trim() && path.trim() ? 1 : 0.5 }]}>
        <ThemedText style={styles.buttonText}>{saving ? '…' : '+ Ajouter au menu'}</ThemedText>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.two },
  rowText: { fontSize: 15 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  button: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
