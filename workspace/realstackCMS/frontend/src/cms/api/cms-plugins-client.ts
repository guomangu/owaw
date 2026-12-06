import { cmsGet } from './client-base';

export interface PluginSlot {
  area: 'tab' | 'fieldWidget' | 'cardSlot' | 'pageBlock';
  name: string;
  label: string;
  component?: string;
  route?: string;
  plugin: string;
  meta?: Record<string, unknown>;
}

export interface PluginsManifest {
  items: { name: string; version: string }[];
  slots: PluginSlot[];
  mcpTools: { name: string; description: string; inputSchema: Record<string, unknown> }[];
  workers: { plugin: string; queue: string; name: string }[];
}

/** Manifest des plugins actifs (D15) : GET /api/v1/plugins (scope site:read). */
export const cmsPlugins = {
  list(signal?: AbortSignal): Promise<PluginsManifest> {
    return cmsGet('/api/v1/plugins', signal);
  },
};
