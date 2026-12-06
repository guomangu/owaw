import type { CmsPlugin, PluginContext } from '../../src/cms/plugins/plugin.types.js'

/** Plugin fixture pour tester le chargement `path:` (imports type-only : aucun runtime requis). */
export default function samplePlugin(_ctx: PluginContext): CmsPlugin {
  return {
    name: 'sample',
    version: '0.0.1',
    registerRoutes() {
      /* aucune route */
    },
    registerStudioSlots(addSlot) {
      addSlot({ area: 'tab', name: 'sample', label: 'Sample', component: 'SampleTab' })
    },
  }
}
