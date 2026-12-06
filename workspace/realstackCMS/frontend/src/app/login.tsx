import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { styles } from '@/cms/studio/login-styles';
import { FirstAdminForm } from '@/cms/studio/first-admin-form';
import { LoginForm } from '@/cms/studio/login-form';
import { useTheme } from '@/hooks/use-theme';
import { cmsAuth, type AuthStatus } from '@/cms/api/cms-auth-client';

// Ajout de la balise title pour l'accessibilité et SEO
export function Head() {
  return (
    <>
      <title>Connexion - RealStackCMS</title>
    </>
  );
}

/**
 * Connexion Studio. Si aucun utilisateur n'existe encore, l'écran propose de créer le
 * premier compte (le backend lui donne le rôle admin) au lieu d'un login impossible.
 */
export default function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<AuthStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    cmsAuth.status(controller.signal).then(setStatus).catch(() => setStatus(null));
    return () => controller.abort();
  }, []);

  const registrationOpen = status?.registrationOpen ?? false;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]} 
      contentContainerStyle={[
        styles.container,
        { paddingTop: Platform.OS === 'web' ? 88 : insets.top + Spacing.three, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>
          {registrationOpen ? 'Créer le compte administrateur' : 'Connexion Studio'}
        </ThemedText>
        {registrationOpen ? (
          <FirstAdminForm onCreated={() => router.replace('/studio')} />
        ) : (
          <LoginForm oidcEnabled={status?.oidcConfigured ?? false} onLoggedIn={() => router.replace('/studio')} />
        )}
      </View>
    </ScrollView>
  );
}