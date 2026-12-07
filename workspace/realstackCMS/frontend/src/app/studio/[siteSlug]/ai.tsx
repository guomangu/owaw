import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { GlassSurface } from '@/components/glass-surface';
import { StudioBtn } from '@/cms/studio/studio-btn';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAi } from '@/cms/api/cms-ai-client';
import { SnapshotList } from '@/cms/studio/snapshot-list';
import { TokenCreatePanel } from '@/cms/studio/token-create-panel';

/** Atelier 5 — Console IA : capacités, tokens scopés, snapshots (rollback confirmé). */
export default function AiScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const [msg, setMsg] = useState<string | null>(null); const [audit, setAudit] = useState<{ brokenCount: number; checkedCount: number } | null>(null);
  const fetchCaps = useCallback((signal: AbortSignal) => cmsAi.capabilities(slug, signal), [slug]);
  const caps = useCmsQuery(fetchCaps, `ai:${slug}:capabilities`);

  const auditLinks = async () => { try { setAudit(await cmsAi.auditLinks(slug)); } catch (reason) { setMsg(reason instanceof Error ? reason.message : 'Audit impossible.'); } };
  return <ScreenShell title={`Console IA — /${slug}`}>
        {caps.data ? (
          <GlassSurface depth={2}>
            <ThemedText type="smallBold">Capacités (protocole {caps.data.protocolVersion})</ThemedText>
            <ThemedText style={{ color: theme.textSecondary }}>
              {caps.data.fieldTypes.length} types de champs • profondeur max {caps.data.maxVisualCardDepth} •{' '}
              {caps.data.displayModes.length} modes d&apos;affichage
            </ThemedText>
          </GlassSurface>
        ) : null}
        <StudioBtn onPress={() => void auditLinks()}><ThemedText>Auditer les liens du site</ThemedText></StudioBtn>
        {audit ? <ThemedText>{audit.checkedCount} liens vérifiés • {audit.brokenCount} liens brisés</ThemedText> : null}
        <TokenCreatePanel onError={setMsg} />
        <SnapshotList siteSlug={slug} onMessage={setMsg} />
        {msg ? <ThemedText style={{ color: theme.textSecondary }}>{msg}</ThemedText> : null}
      
  </ScreenShell>;
}

