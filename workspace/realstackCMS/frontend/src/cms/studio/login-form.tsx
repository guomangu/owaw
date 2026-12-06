import { useState } from 'react';
import { Platform, Pressable, TextInput } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { cmsAuth } from '@/cms/api/cms-auth-client';
import { agentProps, emitAgentEvent } from '@/lib/agent-props';
import { ClientApiError } from '@/lib/api';
import { styles } from './login-styles';

/** Connexion email/mot de passe (+ OIDC uniquement s'il est configuré côté serveur). */
export function LoginForm({ oidcEnabled, onLoggedIn }: { oidcEnabled: boolean; onLoggedIn: () => void }) {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    emitAgentEvent('login', 'pending', 'studio');
    try {
      await cmsAuth.login(email.trim(), password);
      emitAgentEvent('login', 'success', 'studio');
      onLoggedIn();
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : 'Erreur de connexion.');
      emitAgentEvent('login', 'error', 'studio');
    } finally {
      setLoading(false);
    }
  };

  const oidc = async () => {
    setError(null);
    try {
      const { authorizationUrl } = await cmsAuth.oidcLogin();
      if (Platform.OS === 'web') window.location.href = authorizationUrl;
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : 'OIDC non configuré sur ce serveur.');
    }
  };

  return (
    <GlassSurface>
      <ThemedText type="smallBold" style={styles.label}>Email</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]} 
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="vous@exemple.com"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Email"
      />
      <ThemedText type="smallBold" style={styles.label}>Mot de passe</ThemedText>
      <TextInput
        style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]} 
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="••••••••"
        placeholderTextColor={theme.textSecondary}
        onSubmitEditing={() => void submit()}
        accessibilityLabel="Mot de passe"
      />
      {error ? <ThemedText style={[styles.error, { color: theme.accent }]}>{error}</ThemedText> : null}
      <Pressable
        accessibilityRole="button"
        disabled={loading}
        onPress={() => void submit()}
        {...agentProps('login-submit', 'login', loading)}
        style={[styles.button, { backgroundColor: theme.accent }, loading && styles.pressed]}>
        <ThemedText style={styles.buttonText}>{loading ? 'Connexion…' : 'Se connecter'}</ThemedText>
      </Pressable>
      {oidcEnabled ? (
        <Pressable accessibilityRole="button" onPress={() => void oidc()} style={[styles.button, styles.oidc, { borderColor: theme.glassBorder }]}> 
          <ThemedText style={[styles.buttonText, { color: theme.text }]}>Connexion OIDC (SSO)</ThemedText>
        </Pressable>
      ) : null}
    </GlassSurface>
  );
}
