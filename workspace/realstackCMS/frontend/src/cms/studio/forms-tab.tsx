import { FormBuilderWorkspace } from './forms/form-builder-workspace';
export { FormEmbedWidget } from './forms/form-embed-widget';
export function FormsTab({ siteSlug }: { siteSlug: string }) { return <FormBuilderWorkspace siteSlug={siteSlug} />; }
