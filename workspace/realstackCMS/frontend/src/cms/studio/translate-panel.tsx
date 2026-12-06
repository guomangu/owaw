import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsI18n } from '@/cms/api/cms-i18n-client';
import type { CmsDocument } from '@/cms/types';
import { ChoiceRow } from './choice-row';

/** Panneau de traduction : choix de la locale cible + création du brouillon traduit (REST). */
export function TranslatePanel({
  siteSlug,
  entityUid,
  doc,
  locales,
}: {
  siteSlug: string;
  entityUid: string;
  doc: CmsDocument;
  locales: string[];
}) {
  const theme = useTheme();
  const options = locales.filter((l) => l !== doc.locale);
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const doTranslate = async () => {
    if (!target) return;
    setBusy(true);
    setResult(null);
    try {
      const draft = (await cmsI18n.translate(siteSlug, entityUid, doc.id, target)) as { id: string; locale: string; status: string };
      setResult(`Brouillon ${draft.locale} créé (${draft.id.slice(0, 8)})`);
    } catch {
      setResult('Traduction impossible (locale non activée ?).');
    } finally {
      setBusy(false);
    }
  };

  if (options.length === 0) return null;
  return (
    <GlassSurface depth={2} style={styles.panel}>
      <ThemedText type="smallBold">Traduire « {doc.slug ?? doc.id.slice(0, 8)} »</ThemedText>
      <ChoiceRow options={options} selected={target} onSelect={setTarget} />
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          disabled={busy || !target}
          onPress={() => void doTranslate()}
          style={[styles.button, { backgroundColor: theme.accent }, (busy || !target) && styles.pressed]}>
          <ThemedText style={styles.buttonText}>{busy ? 'Traduction…' : `Traduire en ${target || '…'}`}</ThemedText>
        </Pressable>
      </View>
      {result ? <ThemedText style={styles.result}>{result}</ThemedText> : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { gap: Spacing.two, padding: Spacing.three },
  row: { flexDirection: 'row' },
  button: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  pressed: { opacity: 0.78 },
  result: { fontSize: 13 },
});
