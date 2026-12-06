import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cmsAuth } from '@/cms/api/cms-auth-client';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import { ClientApiError } from '@/lib/api';
import { styles } from './login-styles';
import { FormField } from './form-field';

/** Création du tout premier compte : le backend lui attribue le rôle admin (aucun utilisateur en base). */
export function FirstAdminForm({ onCreated }: { onCreated: () => void }) {
  const theme = useTheme();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = email.trim().length > 3 && displayName.trim().length > 0 && password.length >= 8;

  const submit = async () => {
    setLoading(true);
    setError(null);
    emitAgentEvent('register-first-admin', 'pending', 'login');
    try {
      await cmsAuth.register({ email: email.trim(), displayName: displayName.trim(), password });
      emitAgentEvent('register-first-admin', 'success', 'login');
      onCreated();
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : 'Création du compte impossible.');
      emitAgentEvent('register-first-admin', 'error', 'login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassSurface>
      <FormField label="Nom affiché" value={displayName} onChangeText={setDisplayName} placeholder="Votre nom" />
      <FormField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="vous@exemple.com" />
      <FormField label="Mot de passe (8 caractères min.)" value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" onSubmitEditing={() => valid && void submit()} />
      {error ? <ThemedText style={[styles.error, { color: theme.accent }]}>{error}</ThemedText> : null}
      <Pressable
        accessibilityRole="button"
        disabled={loading || !valid}
        onPress={() => void submit()}
        {...agentProps('register-first-admin', 'login', loading)}
        style={[styles.button, { backgroundColor: theme.accent }, (loading || !valid) && styles.pressed]}>
        <ThemedText style={styles.buttonText}>{loading ? 'Création…' : 'Créer le compte administrateur'}</ThemedText>
      </Pressable>
      <ThemedText style={[local.hint, { color: theme.textSecondary }]}>
        Aucun compte n’existe encore : ce premier compte reçoit le rôle administrateur.
      </ThemedText>
    </GlassSurface>
  );
}

const local = StyleSheet.create({
  hint: { fontSize: 14, marginTop: 8 },
});
