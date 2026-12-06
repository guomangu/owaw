import { useCallback, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncSection } from '@/components/async-section';
import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsForms, type FormDef, type FormSubmission } from '@/cms/api/cms-forms-client';
import type { FieldSlotBinding } from '@/cms/types';

/** Onglet Studio du plugin forms (D12) : formulaires du site + dernières soumissions. */
export function FormsTab({ siteSlug }: { siteSlug: string }) {
  const theme = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const forms = useCmsQuery(useCallback((s: AbortSignal) => cmsForms.list(siteSlug, s), [siteSlug]), `forms:${siteSlug}`);
  const subs = useCmsQuery(
    useCallback((s: AbortSignal) => (selected ? cmsForms.submissions(siteSlug, selected, s) : Promise.resolve({ items: [] as FormSubmission[] })), [siteSlug, selected]),
    `forms:${siteSlug}:${selected ?? 'none'}`
  );

  const remove = async (uid: string) => {
    await cmsForms.remove(siteSlug, uid);
    forms.reload();
    if (selected === uid) setSelected(null);
  };

  return (
    <View style={{ gap: Spacing.two }}>
      <ThemedText type="subtitle">Formulaires</ThemedText>
      <AsyncSection loading={forms.loading} error={forms.error} isEmpty={(forms.data?.items ?? []).length === 0} loadingLabel="Chargement…" emptyTitle="Aucun formulaire" emptyDescription="Créez-en un via l'API admin (plugin forms)." onRetry={forms.reload}>
        <View style={{ gap: Spacing.two }}>
          {(forms.data?.items ?? []).map((form: FormDef) => (
            <GlassSurface key={form.id} depth={2}>
              <Pressable accessibilityRole="button" onPress={() => setSelected(selected === form.uid ? null : form.uid)}>
                <ThemedText type="smallBold">{form.name} <ThemedText style={{ color: theme.textSecondary }}>({form.uid})</ThemedText></ThemedText>
                <ThemedText style={{ color: theme.textSecondary }}>{form.fields.length} champ(s) — {form.status}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void remove(form.uid)} style={{ marginTop: Spacing.one, alignSelf: 'flex-start', backgroundColor: theme.accent, borderRadius: Radius.pill, paddingHorizontal: Spacing.two, minHeight: 32, justifyContent: 'center' }}>
                <ThemedText style={{ color: '#ffffff', fontSize: 13 }}>Supprimer</ThemedText>
              </Pressable>
            </GlassSurface>
          ))}
        </View>
      </AsyncSection>
      {selected ? (
        <AsyncSection loading={subs.loading} error={subs.error} isEmpty={(subs.data?.items ?? []).length === 0} loadingLabel="Soumissions…" emptyTitle="Aucune soumission" emptyDescription="Le formulaire public n'a encore reçu aucune soumission." onRetry={subs.reload}>
          <View style={{ gap: Spacing.one }}>
            {(subs.data?.items ?? []).slice(0, 20).map((sub) => (
              <GlassSurface key={sub.id} depth={1}>
                <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>{sub.status} — {new Date(sub.createdAt).toLocaleString('fr-FR')} — {sub.ip ?? 'ip ?'}</ThemedText>
                <ThemedText>{JSON.stringify(sub.data).slice(0, 160)}</ThemedText>
              </GlassSurface>
            ))}
          </View>
        </AsyncSection>
      ) : null}
    </View>
  );
}

/** Widget de champ `plugin:FormEmbedWidget` (D15/D12) : mini-formulaire de soumission embarqué. */
export function FormEmbedWidget({ binding }: { binding?: FieldSlotBinding }) {
  const theme = useTheme();
  const params = useLocalSearchParams<{ siteSlug: string }>();
  const slug = String(params.siteSlug ?? '');
  const formUid = String(((binding as unknown as { meta?: Record<string, unknown> } | undefined)?.meta?.formUid) ?? '');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  if (!formUid) return <ThemedText style={{ color: theme.textSecondary }}>FormEmbedWidget : meta.formUid requis.</ThemedText>;
  const submit = async () => {
    try {
      const res = await cmsForms.submitPublic(slug, formUid, { email });
      setStatus(res.ok ? `Envoyé (${res.status})` : `Refusé (${res.status})`);
    } catch (e) {
      setStatus(`Erreur : ${(e as Error).message}`);
    }
  };
  return (
    <View style={{ gap: Spacing.one }}>
      <TextInput value={email} onChangeText={setEmail} placeholder="votre@email.fr" keyboardType="email-address" autoCapitalize="none" style={{ backgroundColor: theme.glass, color: theme.text, borderColor: theme.glassBorder, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.two, minHeight: 44 }} />
      <Pressable accessibilityRole="button" onPress={() => void submit()} style={{ alignSelf: 'flex-start', backgroundColor: theme.accent, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, minHeight: 40, justifyContent: 'center' }}>
        <ThemedText style={{ color: '#ffffff', fontWeight: '600' }}>Envoyer</ThemedText>
      </Pressable>
      {status ? <ThemedText style={{ color: theme.textSecondary, fontSize: 13 }}>{status}</ThemedText> : null}
    </View>
  );
}
