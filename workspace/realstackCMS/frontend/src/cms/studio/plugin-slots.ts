import { useCallback, type ComponentType } from 'react';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsPlugins, type PluginsManifest, type PluginSlot } from '@/cms/api/cms-plugins-client';
import { FormEmbedWidget, FormsTab } from './forms-tab';

export type { PluginsManifest, PluginSlot };

/** Manifest des plugins actifs côté Studio (D15). */
export function usePluginSlots() {
  return useCmsQuery(useCallback((signal: AbortSignal) => cmsPlugins.list(signal), []), 'plugins:manifest');
}

/** Registre local des composants de slots exposés par les plugins (D15). */
const SLOT_COMPONENTS: Record<string, ComponentType<any>> = {
  FormsTab,
  FormEmbedWidget,
};

/** Résout un nom de composant de slot (ex. `FormsTab`) ; null si inconnu. */
export function resolvePluginComponent(name?: string): ComponentType<any> | null {
  return (name && SLOT_COMPONENTS[name]) || null;
}

/** Slots onglet visibles dans la barre Studio. */
export function tabSlots(manifest: PluginsManifest | null): PluginSlot[] {
  return (manifest?.slots ?? []).filter((s) => s.area === 'tab');
}
