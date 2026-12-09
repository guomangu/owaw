import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cmsMedia, type CmsMediaItem } from '@/cms/api/cms-media-client';
import { focalFromTap } from './focal-math';
import { StudioBtn } from './studio-btn';

/** Carte média DAM : miniature (preset thumb), tap pour poser le point focal, suppression. */
export function MediaCard({
  siteSlug,
  item,
  focalMode,
  onChanged,
  selected = false,
  onToggle,
  onDetails,
}: {
  siteSlug: string;
  item: CmsMediaItem;
  focalMode: boolean;
  onChanged: () => void;
  selected?: boolean;
  onToggle?: () => void;
  onDetails?: () => void;
}) {
  const theme = useTheme();
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [busy, setBusy] = useState(false);

  const onTap = async (locationX: number, locationY: number) => {
    if (!focalMode) return;
    const focal = focalFromTap(locationX, locationY, size.w, size.h);
    setBusy(true);
    try {
      await cmsMedia.setFocal(siteSlug, item.id, focal.focalX, focal.focalY);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await cmsMedia.remove(siteSlug, item.id);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={(e) => void onTap(e.nativeEvent.locationX ?? 0, e.nativeEvent.locationY ?? 0)}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <Image source={{ uri: cmsMedia.transformUrl(siteSlug, item.id, { preset: 'thumb' }) }} style={styles.thumb} contentFit="cover" />
        {focalMode ? <ThemedText style={styles.focalHint}>tap = point focal ({item.focalX}, {item.focalY})</ThemedText> : null}
      </Pressable>
      <ThemedText style={styles.name} numberOfLines={1}>{item.filename}</ThemedText>
      {onToggle ? <StudioBtn accessibilityRole="checkbox" accessibilityState={{ checked: selected }} variant={selected ? 'primary' : 'secondary'} onPress={onToggle}><ThemedText style={{ color: selected ? '#fff' : theme.text }}>{selected ? '✓ Sélectionné' : 'Sélectionner'}</ThemedText></StudioBtn> : null}
      {onDetails ? <Pressable accessibilityRole="button" onPress={onDetails}><ThemedText>Détails</ThemedText></Pressable> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void remove()} style={styles.del}>
        <ThemedText style={styles.delText}>Supprimer</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 160, borderRadius: Radius.card, padding: Spacing.two, gap: Spacing.one },
  thumb: { width: '100%', height: 110, borderRadius: Radius.tag },
  name: { fontSize: 12 },
  focalHint: { fontSize: 11, color: '#ffffff' },
  del: { minHeight: 36, justifyContent: 'center' },
  delText: { fontSize: 12, color: '#d02b20' },
});
