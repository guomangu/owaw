import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsAdmin } from '../api/cms-admin-client';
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

  return (
    <GlassSurface depth={2} style={styles.card}>
      <ThemedText type="smallBold">Ou partez d’un modèle prêt à l’emploi</ThemedText>
      <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>Un site complet créé en 1 clic : structure, apparence, pages et exemples.</ThemedText>
      <View style={styles.row}>
        {SITE_TEMPLATES.map((tpl, idx) => (
          <Pressable
            key={tpl.id}
            accessibilityRole="button"
            disabled={busyId !== null}
            onPress={() => void start(tpl)}
            style={[styles.tpl, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder, opacity: busyId && busyId !== tpl.id ? 0.5 : 1 }]}>
            <View style={styles.tplHeading}>
              <View style={[styles.numberBadge, { backgroundColor: theme.accent }]}><ThemedText style={styles.numberText}>{idx + 1}</ThemedText></View>
              <ThemedText style={styles.tplName}>{tpl.name}</ThemedText>
            </View>
            <ThemedText style={[styles.hint, { color: theme.textSecondary }]}>{tpl.hint}</ThemedText>
            <ThemedText style={{ color: theme.accent, fontWeight: '600' }}>{busyId === tpl.id ? 'Création…' : 'Choisir ce modèle'}</ThemedText>
          </Pressable>
        ))}
      </View>
      {error ? <ThemedText style={{ color: theme.danger }}>{error}</ThemedText> : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two },
  hint: { fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tpl: {
    flex: 1,
    minWidth: 180,
    minHeight: 48,
    borderRadius: Radius.input,
    borderWidth: 1,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  tplName: { fontSize: 16, fontWeight: '600' },
  tplHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  numberBadge: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  numberText: { color: '#ffffff', fontWeight: '700' },
});
