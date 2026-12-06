import { cmsAdmin } from '../api/cms-admin-client';
import { cmsContent } from '../api/cms-content-client';
import type { SiteTemplate, TemplateEntity } from './site-templates';

/** Construit la carte d'aperçu d'une entité (en-tête = 1er champ texte, corps = texte long, tags = enum/booléen). */
function cardSlotsFor(entity: TemplateEntity): Record<string, unknown[]> {
  const strings = entity.fields.filter((f) => f.fieldType === 'string' || f.fieldType === 'slug');
  const texts = entity.fields.filter((f) => f.fieldType === 'text');
  const tags = entity.fields.filter((f) => f.fieldType === 'enum' || f.fieldType === 'boolean' || f.fieldType === 'date');
  return {
    header: strings.length ? [{ kind: 'field', path: strings[0].name, widget: 'title' }] : [],
    body: texts.length ? [{ kind: 'field', path: texts[0].name, widget: 'text' }] : [],
    tags: tags.map((f) => ({ kind: 'field', path: f.name, widget: 'tag' })),
  };
}

/** Applique un modèle complet sur un site existant : entités + champs + carte + vue + pages + exemples. */
export async function applySiteTemplate(siteSlug: string, template: SiteTemplate): Promise<void> {
  for (const entity of template.entities) {
    await cmsAdmin.createEntityType(siteSlug, {
      uid: entity.uid,
      displayName: entity.displayName,
      singularName: entity.singularName,
      pluralName: entity.pluralName,
      kind: 'collection',
    });
    for (const field of entity.fields) {
      await cmsAdmin.addField(siteSlug, entity.uid, { name: field.name, label: field.label, fieldType: field.fieldType });
    }
    await cmsAdmin.createCard(siteSlug, {
      uid: `card-${entity.uid}`,
      name: `Carte ${entity.displayName}`,
      entityUid: entity.uid,
      defaultDepth: 1,
      layoutVariant: 'default',
      slots: cardSlotsFor(entity),
    });
    await cmsAdmin.createView(siteSlug, {
      uid: `view-${entity.uid}`,
      name: `Liste de ${entity.pluralName}`,
      entityUid: entity.uid,
      queryConfig: { entityUid: entity.uid, filters: {}, sort: '', limit: 20 },
      displayMode: 'grid',
      cardTemplateUid: `card-${entity.uid}`,
    });
    for (const [i, sample] of (template.samples[entity.uid] ?? []).entries()) {
      await cmsContent.create(siteSlug, entity.uid, { data: sample, slug: String(sample.slug ?? `${entity.uid}-${i + 1}`), status: 'published' }, undefined, `tpl-${template.id}-${entity.uid}-${i}`);
    }
  }
  for (const page of template.pages) {
    await cmsAdmin.createPage(siteSlug, {
      slug: page.slug,
      path: page.path,
      title: page.title,
      status: 'published',
      ...(page.blocks?.length ? { blocks: page.blocks } : {}),
    });
  }
  // Menu du site (site.navigation) : géré comme un template, éditable ensuite dans l'atelier Pages.
  await cmsAdmin.patchSite(siteSlug, { navigation: template.navigation });
}
