type ReviewMetafield = {value: string} | null | undefined;
export type ProductReviewSummary = {
  ratingValue: number;
  reviewCount: number;
  bestRating: number;
  worstRating: number;
};

function numeric(value: unknown): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/** One public product-specific aggregate; never combine app counts or invent ratings. */
export function parseProductReview(
  rating: ReviewMetafield,
  count: ReviewMetafield,
): ProductReviewSummary | null {
  const reviewCount = numeric(count?.value);
  if (reviewCount === undefined || !Number.isSafeInteger(reviewCount) || reviewCount <= 0 || !rating?.value) return null;
  try {
    const source: unknown = JSON.parse(rating.value);
    if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
    const values = source as Record<string, unknown>;
    const ratingValue = numeric(values.value);
    const worstRating = numeric(values.scale_min);
    const bestRating = numeric(values.scale_max);
    if (ratingValue === undefined || worstRating === undefined || bestRating === undefined ||
        worstRating < 0 || bestRating <= worstRating || ratingValue < worstRating || ratingValue > bestRating) return null;
    return {ratingValue, reviewCount, bestRating, worstRating};
  } catch {
    return null;
  }
}

type SchemaImage = {url?: string | null} | null | undefined;
type SchemaProduct = {
  handle: string;
  title: string;
  vendor?: string | null;
  description?: string | null;
  featuredImage?: SchemaImage;
};
type SchemaVariant = {
  id: string;
  sku?: string | null;
  availableForSale: boolean;
  image?: SchemaImage;
  price: {amount: string; currencyCode: string};
};

function imageUrl(image: SchemaImage): string | undefined {
  if (!image?.url) return;
  try {
    const url = new URL(image.url.startsWith('//') ? 'https:' + image.url : image.url);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return;
  }
}

export function productCanonical(handle: string, locale: 'de' | 'en'): string {
  return new URL(`${locale === 'en' ? '/en' : ''}/products/${handle}`, 'https://leaferservice.com').href;
}

export function productCanonicalLink(handle: string | null | undefined, locale: 'de' | 'en') {
  return handle ? [{tagName: 'link' as const, rel: 'canonical', href: productCanonical(handle, locale)}] : [];
}

export function productSeoTitle(title: string): string {
  const clean = title.trim().replace(/(?:\s*\|\s*LEAFerservice)+$/i, '').trim();
  return `${clean || 'Produkt'} | LEAFerservice`;
}

export function buildProductSchema(
  product: SchemaProduct,
  variant: SchemaVariant | null | undefined,
  locale: 'de' | 'en',
  name: string = product.title,
  review: ProductReviewSummary | null = null,
) {
  // Keep the established public canonical product route, never use a preview deployment origin.
  const canonical = productCanonical(product.handle, locale);
  const image = imageUrl(variant?.image) ?? imageUrl(product.featuredImage);
  const vendor = product.vendor?.trim();
  const amount = numeric(variant?.price.amount);
  const currency = variant?.price.currencyCode;
  const variantId = variant?.id.match(/^gid:\/\/shopify\/ProductVariant\/(\d+)$/)?.[1];
  const offerUrl = variantId ? `${canonical}?variant=${variantId}` : canonical;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonical}#product`,
    name,
    url: canonical,
    ...(product.description?.trim() ? {description: product.description.trim()} : {}),
    ...(vendor ? {brand: {'@type': 'Brand', name: vendor}} : {}),
    ...(variant?.sku?.trim() ? {sku: variant.sku} : {}),
    ...(image ? {image: [image]} : {}),
    ...(variant && amount !== undefined && amount >= 0 && currency && /^[A-Z]{3}$/.test(currency) ? {
      offers: {
        '@type': 'Offer',
        price: variant.price.amount,
        priceCurrency: currency,
        availability: variant.availableForSale ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: offerUrl,
      },
    } : {}),
    ...(review ? {aggregateRating: {'@type': 'AggregateRating', ...review}} : {}),
  };
}

/** JSON strings can contain HTML end tags; never emit literal '<' into a script element. */
export function serializeProductSchema(schema: ReturnType<typeof buildProductSchema>): string {
  return JSON.stringify(schema).replace(/</g, '\\u003c');
}
