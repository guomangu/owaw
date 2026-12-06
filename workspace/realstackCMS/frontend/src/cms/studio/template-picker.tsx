import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { StudioBtn } from './studio-btn';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TemplateOptions } from './template-options';
import { cmsAdmin } from '../api/cms-admin-client';
import { cmsCanvas } from '../api/cms-canvas-client';
import { carouselPreset } from './canvas/catalog';
import { applySiteTemplate } from './apply-template';
import { SITE_TEMPLATES, type SiteTemplate } from './site-templates';

/**
 * Modèles de départ « clé en main » : crée un site pré-rempli en 1 clic
 * (résout le syndrome de la page blanche — docs/14 §7, surpasse Strapi §8.2).
 */
export function TemplatePicker({ onCreated }: { onCreated: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const seq = useRef(0);
  const [error, setError] = useState<string | null>(null);

  const start = async (tpl: SiteTemplate) => {
    setBusyId(tpl.id);
    setError(null);
    try {
      seq.current += 1;
      const slug = `${tpl.id}-${seq.current}`;
      const site = await cmsAdmin.createSite({ slug, name: tpl.name });
      await applySiteTemplate(site.slug, tpl);
      onCreated();
      router.push(`/studio/${site.slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Modèle indisponible.');
      setBusyId(null);
    }
  };

  const startRecipe = async () => { const template = SITE_TEMPLATES.find((item) => item.id === 'blog'); if (!template) return; setBusyId(template.id); try { const site = await cmsAdmin.createSite({ slug: `portail-blog-${Date.now().toString(36)}`, name: 'Portail Blog & Carrousel' }); await applySiteTemplate(site.slug, template); const pages = await cmsAdmin.listPages(site.slug) as { items: { id: string; path: string }[] }; const home = pages.items.find((page) => page.path === '/'); if (home) await cmsCanvas.page(site.slug, home.id, carouselPreset()); router.push(`/studio/${site.slug}/canvas${home ? `?pageId=${home.id}` : ''}`); onCreated(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Recette indisponible.'); setBusyId(null); } };

  return (
    <GlassSurface depth={2} style={styles.card}>
      <ThemedText type="smallBold">Ou partez d’un modèle prêt à l’emploi</ThemedText>
      <ThemedText style={{ fontSize: 14, color: theme.textSecondary }}>Un site complet créé en 1 clic : structure, apparence, pages et exemples.</ThemedText>
      <StudioBtn variant="primary" disabled={busyId !== null} onPress={() => void startRecipe()}><ThemedText style={{ color: '#fff' }}>Recette : Portail Blog & Carrousel</ThemedText></StudioBtn>
      <TemplateOptions templates={SITE_TEMPLATES} disabled={busyId !== null} busyId={busyId} onSelect={(id) => {
        const template = SITE_TEMPLATES.find((item) => item.id === id);
        if (template) void start(template);
      }} />
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({ card: { padding: Spacing.three, gap: Spacing.two } });
