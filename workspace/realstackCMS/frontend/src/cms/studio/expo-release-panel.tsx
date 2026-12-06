import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsExpo, type ExpoRelease } from '@/cms/api/cms-expo-client';
import { ChoiceRow } from './choice-row';

export const EXPO_CHANNELS = ['production', 'preview', 'dev'];

/** Panneau OTA d'une app Expo : canal, version, publication, rollback, lien de preview. */
export function ExpoReleasePanel({ siteSlug, appSlug, releases, onChanged }: { siteSlug: string; appSlug: string; releases: ExpoRelease[]; onChanged: () => void }) {
  const theme = useTheme();
  const [channel, setChannel] = useState('production');
  const [version, setVersion] = useState('1.0.0');

  const publish = async () => {
    await cmsExpo.publishRelease(siteSlug, appSlug, { channel, version: version.trim() });
    onChanged();
  };

  return (
    <GlassSurface depth={2} style={styles.panel}>
      <ThemedText type="smallBold">OTA — {appSlug}</ThemedText>
      <ChoiceRow options={EXPO_CHANNELS} selected={channel} onSelect={setChannel} />
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder }]}
          value={version}
          onChangeText={setVersion}
          placeholder="1.2.0"
          placeholderTextColor={theme.textSecondary}
        />
        <Pressable accessibilityRole="button" onPress={() => void publish()} style={[styles.button, { backgroundColor: theme.accent }]}>
          <ThemedText style={styles.buttonText}>Publier</ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => void cmsExpo.previewLink(siteSlug, appSlug).then((r) => Platform.OS === 'web' && window.open(r.url, '_blank'))}>
          <ThemedText style={styles.link}>Lien preview</ThemedText>
        </Pressable>
      </View>
      {releases.map((r) => (
        <View key={r.id} style={styles.row}>
          <ThemedText style={styles.msg}>{r.channel} • v{r.version} {r.active ? '★ active' : ''}</ThemedText>
          {!r.active ? (
            <Pressable accessibilityRole="button" onPress={() => void cmsExpo.rollbackRelease(siteSlug, appSlug, r.id).then(onChanged)}>
              <ThemedText style={styles.link}>Rollback</ThemedText>
            </Pressable>
          ) : null}
        </View>
      ))}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center', flexWrap: 'wrap' },
  input: { minHeight: 44, width: 90, borderRadius: Radius.card, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 15 },
  button: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  link: { color: '#4945ff', fontWeight: '600' },
  msg: { fontSize: 13 },
});
