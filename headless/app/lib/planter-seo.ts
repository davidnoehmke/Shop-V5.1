/** Keep planter SEO metadata in the Shopify projection of the Supabase SSOT. */
export const isPlanterCollection = (handle: string) => handle === 'pflanzgefasse';
const planterPages = new Set(['leafers-pflanzgefasse', 'elho-pflanzgefaesse', 'lechuza-pflanzgefaesse']);
export const isPlanterPage = (handle: string) => planterPages.has(handle);

type SeoResource = {title: string; seo?: {title?: string | null; description?: string | null} | null; description?: string | null};

export function planterSeo(resource: SeoResource) {
  const title = resource.seo?.title?.trim() || resource.title;
  const description = resource.seo?.description?.trim() || resource.description?.trim();
  return [
    {title: /leaferservice/i.test(title) ? title : `${title} | LEAFerservice`},
    ...(description ? [{name: 'description', content: description.slice(0, 160)}] : []),
  ];
}
