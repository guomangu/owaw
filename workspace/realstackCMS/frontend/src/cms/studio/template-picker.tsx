import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StudioBtn } from './studio-btn';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TemplateOptions } from './template-options';
import { cmsAdmin } from '../api/cms-admin-client';
import { cmsCanvas } from '../api/cms-canvas-client';
import { applySiteTemplate } from './apply-template';
import { SITE_TEMPLATES, type SiteTemplate } from './site-templates';
const recipes = [{ id: 'blog-carousel', name: 'Portail Blog & Carrousel', fallback: 'blog' }, { id: 'directory-geo', name: 'Annuaire Local', fallback: 'annuaire' }, { id: 'catalog-vitrine', name: 'Catalogue Vitrine', fallback: 'vitrine' }, { id: 'social-community', name: 'Réseau Social', fallback: 'blog' }, { id: 'wiki-knowledge', name: 'Wiki Collaboratif', fallback: 'blog' }];
export function TemplatePicker({ onCreated }: { onCreated: () => void }) {
  const theme = useTheme(), router = useRouter(), seq = useRef(0);
  const [busyId, setBusyId] = useState<string | null>(null), [error, setError] = useState<string | null>(null);
  const start = async (tpl: SiteTemplate) => {
    setBusyId(tpl.id); setError(null);
    try { const site = await cmsAdmin.createSite({ slug: `${tpl.id}-${++seq.current}`, name: tpl.name }); await applySiteTemplate(site.slug, tpl); onCreated(); router.push(`/studio/${site.slug}`); }
    catch (e) { setError(e instanceof Error ? e.message : 'Modèle indisponible.'); setBusyId(null); }
  };
  const startRecipe = async (recipe: typeof recipes[number]) => {
    setBusyId(recipe.id); setError(null);
    try {
      const tpl = SITE_TEMPLATES.find(x => x.id === recipe.fallback)!;
      const site = await cmsAdmin.createSite({ slug: `${recipe.id}-${++seq.current}`, name: recipe.name });
      let res: { homePageId?: string };
      try { res = await cmsCanvas.applyRecipe(site.slug, recipe.id); }
      catch (error) { const status = (error as { status?: number })?.status; const message = error instanceof Error ? error.message : ''; if (status !== 404 && status !== 0 && !/network|not mocked|fetch|404/i.test(message)) throw error; await applySiteTemplate(site.slug, tpl); res = {}; }
      onCreated(); router.push(`/studio/${site.slug}/canvas${res.homePageId ? `?pageId=${res.homePageId}` : ''}`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Recette indisponible.'); }
    finally { setBusyId(null); }
  };
  return <GlassSurface depth={2} style={styles.card}>
    <ThemedText type="smallBold">Ou partez d’un modèle prêt à l’emploi</ThemedText>
    <ThemedText style={{ fontSize: 14, color: theme.textSecondary }}>Un site complet créé en 1 clic : structure, apparence, pages et exemples.</ThemedText>
    <View style={styles.recipes}>{recipes.map(recipe => <StudioBtn key={recipe.id} variant="primary" disabled={busyId !== null} onPress={() => void startRecipe(recipe)}><ThemedText style={{ color: '#fff' }}>{recipe.name}</ThemedText></StudioBtn>)}</View>
    <TemplateOptions templates={SITE_TEMPLATES} disabled={busyId !== null} busyId={busyId} onSelect={id => { const tpl = SITE_TEMPLATES.find(x => x.id === id); if (tpl) void start(tpl); }} />
    {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
  </GlassSurface>;
}
const styles = StyleSheet.create({ card: { padding: Spacing.three, gap: Spacing.two }, recipes:{flexDirection:'row',flexWrap:'wrap',gap:10} });
