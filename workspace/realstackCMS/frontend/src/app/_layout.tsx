import { DarkTheme, DefaultTheme, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
// Variante web sûre à l'hydratation : 'light' au premier rendu (identique au SSR),
// puis préférence système après hydratation — sinon React #418 en mode sombre.
import { useColorScheme } from '@/hooks/use-color-scheme';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { SESSION_EXPIRED_EVENT } from '@/cms/api/client-base';

// Ajout de la balise title pour l'accessibilité et SEO
export function Head() {
  return (
    <>
      <title>Studio - RealStackCMS</title>
    </>
  );
}

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();

  // Session expirée (refresh impossible) : retour global à l'écran de connexion,
  // même depuis un sous-écran du Studio (évite les 401 persistants en console).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onExpired = () => {
      if (!window.location.pathname.startsWith('/login')) router.replace('/login');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [router]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
  );
}