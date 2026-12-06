import { useCallback, useState } from 'react';
import { cmsContent } from '@/cms/api/cms-content-client';
import type { RsSource } from '@/cms/renderer/visual-edit';
import type { CmsDocument } from '@/cms/types';

/** Relai des clics `rs:edit` de l'aperçu live vers l'éditeur de document (D10). */
export function usePreviewEdit(siteSlug: string, onSaved: () => void) {
  const [editing, setEditing] = useState<{ doc: CmsDocument; field: string } | null>(null);
  const onEdit = useCallback(
    async (src: RsSource) => {
      const doc = await cmsContent.findOne(siteSlug, src.entityUid, src.docId, ['*']);
      setEditing({ doc, field: src.field });
    },
    [siteSlug]
  );
  const open = useCallback((doc: CmsDocument, field: string) => setEditing({ doc, field }), []);
  const close = useCallback(() => setEditing(null), []);
  const handleSaved = useCallback(() => {
    setEditing(null);
    onSaved();
  }, [onSaved]);
  return { editing, onEdit, open, close, handleSaved };
}
