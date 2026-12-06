import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';
import { FormField } from './form-field';
import { ChoiceRow } from './choice-row';

const SCOPE_GROUPS: { label: string; scopes: string[] }[] = [
  { label: 'Lecture', scopes: ['ai:read', 'content:read'] },
  { label: 'Schéma', scopes: ['schema:read', 'schema:write'] },
  { label: 'Cartes', scopes: ['cards:read', 'cards:write'] },
  { label: 'Contenus', scopes: ['content:write', 'content:publish'] },
  { label: 'Blueprint complet', scopes: ['blueprint:apply', 'snapshot:rollback', '*'] },
];

/** Panneau "+ Token IA" : cases à cocher de scopes puis génération (token affiché une seule fois). */
export function TokenCreatePanel({ onError, onCreated }: { onError: (message: string) => void; onCreated?: () => void }) {
  const theme = useTheme();
  const [scopes, setScopes] = useState<string[]>(['ai:read']);
  const [plainToken, setPlainToken] = useState<string | null>(null);
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [kind, setKind] = useState('api'); const [expiresAt, setExpiresAt] = useState('');

  const createToken = async () => {
    try {
      const res = (await cmsAdmin.createToken({ name: name.trim() || `token-${Date.now()}`, description, kind, scopes, expiresAt: expiresAt || null })) as { token?: string };
      setPlainToken(res.token ?? null);
      onCreated?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Création impossible.');
    }
  };

  return (
    <GlassSurface depth={2}>
      <ThemedText type="smallBold">+ Token IA (scopes)</ThemedText>
      <FormField label="Nom du jeton" value={name} onChangeText={setName} />
      <FormField label="Description" value={description} onChangeText={setDescription} />
      <ChoiceRow options={['api', 'admin', 'transfer']} selected={kind} onSelect={setKind} />
      <FormField label="Expiration ISO (facultative)" value={expiresAt} onChangeText={setExpiresAt} placeholder="2027-01-01T00:00:00Z" />
      {SCOPE_GROUPS.map((group) => (
        <View key={group.label} style={styles.rowWrap}>
          <ThemedText style={styles.groupLabel}>{group.label}</ThemedText>
          {group.scopes.map((scope) => (
            <Pressable
              key={scope}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: scopes.includes(scope) }}
              onPress={() => setScopes((s) => (s.includes(scope) ? s.filter((x) => x !== scope) : [...s, scope]))}
              style={[styles.choice, { backgroundColor: scopes.includes(scope) ? theme.backgroundSelected : theme.backgroundElement }]}>
              <ThemedText style={styles.choiceText}>
                {scopes.includes(scope) ? '☑' : '☐'} {scope}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => void createToken()} style={[styles.tagButton, { backgroundColor: theme.accent }]}>
        <ThemedText style={styles.tagText}>Créer le token</ThemedText>
      </Pressable>
      {plainToken ? (
        <ThemedText style={styles.tokenText} selectable>
          {plainToken} (affiché une seule fois)
        </ThemedText>
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  groupLabel: { fontSize: 15, fontWeight: '700', width: '100%' },
  choice: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  choiceText: { fontSize: 15 },
  tagButton: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  tagText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  tokenText: { fontSize: 13, fontFamily: 'monospace' as never },
});
