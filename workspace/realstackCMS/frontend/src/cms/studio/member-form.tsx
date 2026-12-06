import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAuth, type Member } from '@/cms/api/cms-auth-client';
import { ChoiceRow } from './choice-row';
import { formToRules, ROLE_SLUGS, rulesToForm, type MemberRulesForm } from './member-rules';

/** Formulaire membre : rôle + règles ligne/champ (row-level/field-level) aplaties en CSV. */
export function MemberForm({ siteSlug, member, onSaved, onClose }: { siteSlug: string; member: Member | null; onSaved: () => void; onClose: () => void }) {
  const theme = useTheme();
  const initial: MemberRulesForm = member ? rulesToForm(member.roleSlug, member.rowRules, member.fieldRules) : { roleSlug: 'editor', ownOnly: false, allowedStatuses: '', allow: '', deny: '' };
  const [userId, setUserId] = useState(member?.userId ?? '');
  const [form, setForm] = useState<MemberRulesForm>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const rules = formToRules(form);
      await cmsAuth.upsertMember(siteSlug, { userId: userId.trim(), roleSlug: rules.roleSlug, rowRules: rules.rowRules, fieldRules: rules.fieldRules });
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassSurface depth={2} style={styles.panel}>
      <ThemedText type="smallBold">{member ? `Membre ${member.userId}` : 'Nouveau membre'}</ThemedText>
      <TextInput style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]} value={userId} onChangeText={setUserId} placeholder="userId" placeholderTextColor={theme.textSecondary} editable={!member} />
      <ChoiceRow options={[...ROLE_SLUGS]} selected={form.roleSlug} onSelect={(roleSlug) => setForm({ ...form, roleSlug })} />
      <Pressable accessibilityRole="checkbox" onPress={() => setForm({ ...form, ownOnly: !form.ownOnly })} style={styles.checkRow}>
        <ThemedText>{form.ownOnly ? '☑' : '☐'} ownOnly (ses propres lignes)</ThemedText>
      </Pressable>
      {(['allowedStatuses', 'allow', 'deny'] as const).map((key) => (
        <TextInput
          key={key}
          style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]}
          value={form[key]}
          onChangeText={(v) => setForm({ ...form, [key]: v })}
          placeholder={key === 'allowedStatuses' ? 'Statuts autorisés (CSV)' : key === 'allow' ? 'Champs autorisés (CSV)' : 'Champs interdits (CSV)'}
          placeholderTextColor={theme.textSecondary}
        />
      ))}
      {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" disabled={busy || !userId.trim()} onPress={() => void save()} style={[styles.button, { backgroundColor: theme.accent }]}>
          <ThemedText style={styles.buttonText}>Enregistrer</ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, styles.close, { borderColor: theme.glassBorder }]}>
          <ThemedText style={{ color: theme.text }}>Annuler</ThemedText>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { gap: Spacing.two, padding: Spacing.three },
  input: { minHeight: 44, borderRadius: Radius.card, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 15 },
  checkRow: { minHeight: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: Spacing.two },
  button: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  close: { backgroundColor: 'transparent', borderWidth: 1 },
  error: { color: '#d02b20', fontSize: 13 },
});
