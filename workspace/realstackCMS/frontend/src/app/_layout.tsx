import { DarkTheme, DefaultTheme, ThemeProvider, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import Head from 'expo-router/head';
// Variante web sûre à l'hydratation : 'light' au premier rendu (identique au SSR),
// puis préférence système après hydratation — sinon React #418 en mode sombre.
import { useColorScheme } from '@/hooks/use-color-scheme';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { SESSION_EXPIRED_EVENT } from '@/cms/api/client-base';
import { ErrorBoundaryView } from '@/components/ErrorBoundaryView';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorBoundaryView error={error} retry={retry} />;
}

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const pathname = usePathname();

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
    <>
    <Head><title>Studio — RealStackCMS</title>{pathname.startsWith('/studio') ? <meta name="robots" content="noindex, nofollow" /> : null}</Head>
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <AppTabs />
    </ThemeProvider>
    </>
  );
}
