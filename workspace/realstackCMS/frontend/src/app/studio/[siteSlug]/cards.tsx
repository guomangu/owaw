import { useCallback, useState } from 'react';
import { useStudioSiteSlug } from '@/cms/studio/use-studio-site-slug';
import { View } from 'react-native';
import { ScreenShell } from '@/cms/studio/screen-shell';
import { AsyncSection } from '@/components/async-section';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCmsQuery } from '@/cms/hooks/use-cms-query';
import { cmsAdmin } from '@/cms/api/cms-admin-client';
import { CardBuilderPalette } from '@/cms/studio/card-builder-palette';
import { CardPreviewSection } from '@/cms/studio/card-preview-section';
import type { CardSlotBinding, CardSlotName, CmsEntityType } from '@/cms/types';

/** Atelier 2 — Constructeur ludique de cartes : tap champ puis tap zone de la carte. */
export default function CardsScreen() {
  const theme = useTheme();
  const slug = useStudioSiteSlug();
  const [selectedUid, setSelectedUid] = useState('');
  const [pendingField, setPendingField] = useState<string | null>(null);
  const [slots, setSlots] = useState<Partial<Record<CardSlotName, CardSlotBinding[]>>>({});

  const fetchEntities = useCallback((signal: AbortSignal) => cmsAdmin.listEntityTypes(slug, signal), [slug]);
  const fetchCards = useCallback((signal: AbortSignal) => cmsAdmin.listCards(slug, signal), [slug]);
  const entities = useCmsQuery(fetchEntities, `admin:${slug}:entities`);
  const cards = useCmsQuery(fetchCards, `admin:${slug}:cards`);
  const items = entities.data?.items ?? [];
  const entity = items.find((e: CmsEntityType) => e.uid === selectedUid) ?? items[0];

  const place = (slot: CardSlotName) => {
    if (!pendingField || !entity) return;
    const field = entity.fields.find((f) => f.name === pendingField);
    if (!field) return;
    const binding: CardSlotBinding =
      field.fieldType === 'relation'
        ? { id: `b-${Date.now()}`, kind: 'nested_card', relationField: field.name, cardTemplateUid: '', layout: 'stack', maxItems: 6 }
        : { id: `b-${Date.now()}`, kind: 'field', path: field.name, widget: field.fieldType === 'geo_point' ? 'tag_location' : 'title' };
    setSlots((s) => ({ ...s, [slot]: [...(s[slot] ?? []), binding] }));
    setPendingField(null);
  };

  return <ScreenShell title={`Cartes de /${slug}`}>
        <ThemedText style={{ color: theme.textSecondary, fontSize: 14 }}>L’apparence de vos fiches : choisissez une fiche, un champ, puis une zone.</ThemedText>
        <AsyncSection
          loading={entities.loading}
          error={entities.error}
          isEmpty={!entity}
          loadingLabel="Chargement…"
          emptyTitle="Aucune entité"
          emptyDescription="Créez d'abord une entité dans l'onglet Entités."
          onRetry={entities.reload}>
          <CardBuilderPalette
            entities={items}
            entity={entity}
            pendingField={pendingField}
            slots={slots}
            onSelectEntity={(uid) => {
              setSelectedUid(uid);
              setSlots({});
            }}
            onPickField={setPendingField}
            onPlaceSlot={place}
          />
          <CardPreviewSection siteSlug={slug} entity={entity} slots={slots} cards={cards.data} onSaved={cards.reload} />
        </AsyncSection>
      
  </ScreenShell>;
}

