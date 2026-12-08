import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { Pressable, View, StyleSheet } from 'react-native';

import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { cmsAuth, type Member } from '@/cms/api/cms-auth-client';
import { ChoiceRow } from '@/cms/studio/choice-row';
import { MemberForm } from '@/cms/studio/member-form';
import { ROLE_SLUGS } from '@/cms/studio/member-rules';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { FormField } from '@/cms/studio/form-field';
import { TokenListPanel } from '@/cms/studio/token-list-panel';
import { AdminRolePanel } from '@/cms/studio/admin-role-panel';
import { TokenCreatePanel } from '@/cms/studio/token-create-panel';
import { styles } from '@/cms/studio/styles/team-styles';

/** Atelier Équipe — membres, rôles, règles row/field-level, invitations, tokens API. */
export default function TeamScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const members = useCmsQuery(useCallback((s: AbortSignal) => cmsAuth.listMembers(slug, s), [slug]), `auth:${slug}:members`);
  const tokens = useCmsQuery(useCallback((s: AbortSignal) => cmsAdmin.listTokens(s), []), 'admin:tokens');
  const [formFor, setFormFor] = useState<Member | 'new' | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [msg, setMsg] = useState<string | null>(null);

  const invite = async () => {
    try {
      await cmsAuth.createInvitation({ email: inviteEmail.trim(), roleSlug: inviteRole });
      setMsg(`Invitation envoyée à ${inviteEmail.trim()}`);
      setInviteEmail('');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Invitation impossible.');
    }
  };

  return (
    <ScreenShell title={`Équipe de /${slug}`}>
      <AsyncSection
        loading={members.loading}
        error={members.error}
        isEmpty={!members.data || members.data.items.length === 0}
        loadingLabel="Chargement des membres…"
        emptyTitle="Aucun membre"
        emptyDescription="Invitez un membre ci-dessous."
        onRetry={members.reload}>
        {(members.data?.items ?? []).map((m) => (
          <GlassSurface key={m.id} depth={2} style={styles.memberRow}>
            <ThemedText type="smallBold">{m.userId} — {m.roleSlug}</ThemedText>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => setFormFor(m)}><ThemedText style={styles.link}>Règles</ThemedText></Pressable>
              <Pressable accessibilityRole="button" onPress={() => void cmsAuth.deleteMember(slug, m.id).then(members.reload)}>
                <ThemedText style={styles.danger}>Retirer</ThemedText>
              </Pressable>
            </View>
          </GlassSurface>
        ))}
      </AsyncSection>
      <Pressable accessibilityRole="button" onPress={() => setFormFor('new')} style={StyleSheet.flatten([styles.button, { backgroundColor: theme.accent }])}>
        <ThemedText style={styles.buttonText}>+ Ajouter un membre</ThemedText>
      </Pressable>
      {formFor !== null ? (
        <MemberForm siteSlug={slug} member={formFor === 'new' ? null : formFor} onSaved={members.reload} onClose={() => setFormFor(null)} />
      ) : null}
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Invitation</ThemedText>
        <FormField label="Adresse e-mail" value={inviteEmail} onChangeText={setInviteEmail} placeholder="email@exemple.com" keyboardType="email-address" />
        <ChoiceRow options={[...ROLE_SLUGS]} selected={inviteRole} onSelect={setInviteRole} />
        <Pressable accessibilityRole="button" disabled={!inviteEmail.trim()} onPress={() => void invite()} style={StyleSheet.flatten([styles.button, { backgroundColor: theme.accent }])}>
          <ThemedText style={styles.buttonText}>Envoyer l’invitation</ThemedText>
        </Pressable>
        {msg ? <ThemedText style={styles.msg}>{msg}</ThemedText> : null}
      </GlassSurface>
      <GlassSurface depth={2} style={styles.panel}>
        <ThemedText type="smallBold">Tokens API ({tokens.data?.items?.length ?? 0})</ThemedText>
        <TokenCreatePanel onError={setMsg} onCreated={tokens.reload} />
        <TokenListPanel items={tokens.data?.items ?? []} onChanged={tokens.reload} />
      </GlassSurface>
      <AdminRolePanel />
    </ScreenShell>
  );
}
