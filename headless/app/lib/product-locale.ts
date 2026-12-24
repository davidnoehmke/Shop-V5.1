export type ProductLocale = 'de' | 'en' | 'fr';
export const SHOP_ORIGIN = 'https://leaferservice.com';

export function storefrontRouteLocale(path: string): ProductLocale {
  if (/^\/en(?:\/|$)/.test(path)) return 'en';
  if (/^\/fr\/products\/[^/]+\/?$/.test(path)) return 'fr';
  return 'de';
}

type ProductLanguage = {
  id: string;
  handle: string;
  title: string;
  descriptionHtml?: string | null;
};

function normalizedText(value: string) {
  return value.replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/gu, ' ').trim().toLowerCase();
}

/** Shopify may return the primary-language body when no usable translation exists.
 * The product ID and substantial, distinct localized body must both agree;
 * a translated title or markup differences alone are not sufficient.
 * Freshness cannot be proven from Storefront API responses: FR stays provisional.
 */
export function hasDistinctProductTranslation(
  localized: ProductLanguage | null | undefined,
  primary: ProductLanguage | null | undefined,
) {
  if (!localized || !primary || localized.id !== primary.id) return false;
  const local = normalizedText(localized.descriptionHtml ?? '');
  const original = normalizedText(primary.descriptionHtml ?? '');
  return Boolean(localized.title.trim() && local.length > 0 && original.length > 0 && local !== original);
}

export function productPath(locale: ProductLocale, handle: string) {
  return (locale === 'de' ? '' : '/' + locale) + '/products/' + encodeURIComponent(handle);
}

export function productCanonical(locale: ProductLocale, handle: string) {
  return SHOP_ORIGIN + productPath(locale, handle);
}

type LinkTag = {tagName: 'link'; rel: 'canonical' | 'alternate'; href: string; hrefLang?: string};
type RobotsTag = {name: 'robots'; content: string};

export function productSeoTags({
  locale,
  handle,
  primaryHandle,
  englishHandle,
  verifiedEnglish = false,
}: {
  locale: ProductLocale;
  handle: string;
  primaryHandle?: string | null;
  englishHandle?: string | null;
  verifiedEnglish?: boolean;
}): Array<LinkTag | RobotsTag> {
  const fallbackEnglish = locale === 'en' && !verifiedEnglish;
  const canonical = fallbackEnglish && primaryHandle
    ? productCanonical('de', primaryHandle)
    : productCanonical(locale, handle);
  const links: Array<LinkTag | RobotsTag> = [{tagName: 'link', rel: 'canonical', href: canonical}];
  if (locale === 'fr' || fallbackEnglish) {
    // French is a product-only localized preview; the complete French checkout
    // and freshness review are not yet available. Never advertise it for indexing.
    links.push({name: 'robots', content: 'noindex,follow'});
  } else if (verifiedEnglish && primaryHandle && englishHandle) {
    links.push(
      {tagName: 'link', rel: 'alternate', hrefLang: 'de', href: productCanonical('de', primaryHandle)},
      {tagName: 'link', rel: 'alternate', hrefLang: 'en', href: productCanonical('en', englishHandle)},
    );
  }
  return links;
}

export function frenchPrimaryPath(handle: string, variant: string | null = null) {
  return productPath('de', handle) +
    (variant && /^[1-9]\d*$/.test(variant) ? '?variant=' + variant : '');
}
