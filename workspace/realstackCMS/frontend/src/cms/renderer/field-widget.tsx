import { createElement } from 'react';
import { Image } from 'expo-image';
import { Platform, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FieldSlotBinding } from '../types';
import { RichtextRenderer } from './richtext-renderer';
import { RS_SOURCE_ATTR } from './visual-edit';
import { resolvePluginComponent } from '@/cms/studio/plugin-slots';

/** Rend une valeur scalaire selon son widget de carte (texte, tag, m\u00e9trique, date, image). */
export function FieldWidget({ binding, value, rsSource }: { binding: FieldSlotBinding; value: unknown; rsSource?: string }) {
  const content = <FieldWidgetView binding={binding} value={value} />;
  if (Platform.OS === 'web' && rsSource) return <View {...({ [RS_SOURCE_ATTR]: rsSource, 'data-craft-field': rsSource.split(':')[2] ?? '' } as Record<string, string>)}>{content}</View>;
  return content;
}

function FieldWidgetView({ binding, value }: { binding: FieldSlotBinding; value: unknown }) {
  const theme = useTheme();
  const widget = binding.widget ?? 'title';
  if (widget.startsWith('plugin:')) {
    const PluginComponent = resolvePluginComponent(widget.slice('plugin:'.length));
    if (!PluginComponent) return <ThemedText style={styles.muted}>Widget plugin inconnu : {widget}</ThemedText>;
    return createElement(PluginComponent, { binding, value });
  }
  if (value === null || value === undefined || value === '') {
    return binding.hideIfEmpty ? null : <ThemedText style={styles.muted}>Information indisponible</ThemedText>;
  }
  if (widget === 'image' || widget === 'avatar' || widget === 'gallery') {
    const url = typeof value === 'string' ? value : '';
    if (!url) return null;
    return (
      <Image
        source={{ uri: url }}
        style={[widget === 'avatar' ? styles.avatar : styles.image, { borderRadius: widget === 'avatar' ? Radius.pill : Radius.input }]}
        contentFit="cover"
      />
    );
  }
  if (widget.startsWith('tag')) {
    return (
      <View style={[styles.tag, { backgroundColor: theme.backgroundElement }]}>
        {binding.microLabel ? <ThemedText style={styles.microLabel}>{binding.microLabel}</ThemedText> : null}
        <ThemedText style={styles.tagText}>{formatValue(value)}</ThemedText>
      </View>
    );
  }
  if (widget === 'metric' || widget === 'metric_tag') {
    const prefix = binding.format?.prefix ?? '';
    const suffix = binding.format?.suffix ?? '';
    return <ThemedText style={[styles.metric, { color: theme.text }]}>{`${prefix}${formatValue(value)}${suffix}`}</ThemedText>;
  }
  if (widget === 'date_formatted' || widget === 'date_relative') {
    return <ThemedText style={styles.body}>{formatDate(value)}</ThemedText>;
  }
  if (widget === 'richtext') {
    return <RichtextRenderer value={value} />;
  }
  if (widget === 'paragraph') {
    return <ThemedText style={styles.body} numberOfLines={binding.maxLines ?? undefined}>{formatValue(value)}</ThemedText>;
  }
  if (widget === 'subtitle') return <ThemedText style={[styles.body, { color: theme.textSecondary }]}>{formatValue(value)}</ThemedText>;
  return <ThemedText style={styles.title}>{formatValue(value)}</ThemedText>;
}

export function formatValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'number') return new Intl.NumberFormat('fr-FR').format(value);
  if (Array.isArray(value)) return value.map(formatValue).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function formatDate(value: unknown): string {
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

const styles = StyleSheet.create({
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 25 },
  metric: { fontSize: 17, fontVariant: ['tabular-nums'] as never, fontWeight: '600' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.half,
    paddingVertical: Spacing.one + Spacing.half,
    borderRadius: Radius.tag,
    minHeight: 48,
  },
  tagText: { fontSize: 17 },
  microLabel: { fontSize: 11, opacity: 0.7, textTransform: 'uppercase' },
  muted: { fontSize: 17, opacity: 0.6 },
  image: { width: '100%', aspectRatio: 16 / 9 },
  avatar: { width: 48, height: 48 },
});
