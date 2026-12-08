// OpenAI Ads Manager flat-file feed helpers. No checkout or product writes.
export const CSV_COLUMNS = [
  'item_id', 'title', 'description', 'url', 'brand', 'image_url', 'price',
  'availability', 'seller_name', 'seller_url', 'target_countries',
  'store_country', 'is_eligible_search', 'is_eligible_checkout',
  'is_ads_eligible', 'group_id', 'listing_has_variations',
  'item_group_title', 'product_category', 'condition',
];

export function csvCell(value) {
  const clean = String(value ?? '').replace(/\u0000/g, '').replace(/\r?\n/g, ' ').trim();
  // Prevent formula execution when downloaded CSVs are opened in a spreadsheet.
  const safe = /^[=+@\-\t]/.test(clean) && !/^\-?\d+(\.\d+)?$/.test(clean)
    ? "'" + clean : clean;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function asCsv(rows) {
  return [CSV_COLUMNS.join(','), ...rows.map((row) =>
    CSV_COLUMNS.map((column) => csvCell(row[column])).join(','))].join('\r\n') + '\r\n';
}

function safeHttpsUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function text(value, maxLength) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function buildProductRows(product, verifiedContent) {
  const productId = String(product?.id || '').split('/').pop();
  const handle = String(product?.handle || '');
  const variants = product?.variants?.nodes || [];
  const variantsTruncated = product?.variants?.pageInfo?.hasNextPage === true;
  if (!productId || !/^[a-z0-9][a-z0-9-]*$/.test(handle) || variantsTruncated) {
    throw new Error('Invalid or incomplete product snapshot');
  }
  const baseUrl = safeHttpsUrl('https://leaferservice.com/products/' + handle);
  const title = text(product.title, 150);
  const description = text(verifiedContent?.intro || product.description, 5000);
  const brand = text(product.vendor || 'LEAFerservice', 70);
  const category = text(product.productType, 250);
  if (!title || !description || !brand || !baseUrl) return [];

  // Advertising permission is explicitly opt-in. Merely being published in the
  // storefront is not evidence that supplier advertising rights were granted.
  const adsEligible = product.adsEligibility?.value === 'true';
  const rows = [];
  for (const variant of variants) {
    const variantId = String(variant?.id || '').split('/').pop();
    const price = Number(variant?.price?.amount);
    const currency = variant?.price?.currencyCode;
    const image = safeHttpsUrl(variant?.image?.url || product.featuredImage?.url);
    if (!/^\d+$/.test(variantId) || !Number.isFinite(price) ||
        price <= 0 || currency !== 'EUR' || !image) continue;
    const url = new URL(baseUrl);
    url.searchParams.set('variant', variantId);
    const extra = text(variant.title, 60);
    rows.push({
      item_id: 'shopify-' + variantId,
      title: text(extra && extra !== 'Default Title' ? title + ' - ' + extra : title, 150),
      description,
      url: url.href,
      brand,
      image_url: image,
      price: price.toFixed(2) + ' EUR',
      availability: variant.availableForSale ? 'in_stock' : 'out_of_stock',
      seller_name: 'LEAFerservice',
      seller_url: 'https://leaferservice.com/',
      target_countries: 'DE',
      store_country: 'DE',
      is_eligible_search: 'true',
      is_eligible_checkout: 'false',
      is_ads_eligible: adsEligible ? 'true' : 'false',
      group_id: 'shopify-' + productId,
      listing_has_variations: variants.length > 1 ? 'true' : 'false',
      item_group_title: title,
      product_category: category,
      condition: '',
    });
  }
  return rows;
}
