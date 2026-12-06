import { Slot } from 'expo-router';

/**
 * Layout racine WEB : rendu direct de la route demandée (Stack implicite).
 * (La variante native utilise NativeTabs ; sur web, Tabs ne rend que les onglets
 * déclarés et redirige /login vers / — d'où un simple Slot ici.)
 */
export default function AppTabs() {
  return <Slot />;
}
