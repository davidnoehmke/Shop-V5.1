// Builds a narrow Supabase publication reconciliation from complete, fresh
// Shopify Admin node responses. It performs no network or credential access.
const productGid = /^gid:\/\/shopify\/Product\/[1-9]\d*$/;

export function reviewProductPublications(contentIds, batches) {
  if (!Array.isArray(contentIds) || contentIds.length === 0 || !contentIds.every(id => typeof id === 'string' && productGid.test(id))) {
    throw new Error('invalid content product IDs');
  }
  const expected = new Set(contentIds);
  if (expected.size !== contentIds.length) throw new Error('duplicate content product ID');
  const seen = new Map();
  for (const {ids, response} of batches) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 50 || response?.errors?.length || !Array.isArray(response?.data?.nodes) || response.data.nodes.length !== ids.length) {
      throw new Error('incomplete Shopify response');
    }
    for (const [index, id] of ids.entries()) {
      if (!expected.has(id) || seen.has(id)) throw new Error('unexpected or duplicate product ID');
      const node = response.data.nodes[index];
      if (node === null) { seen.set(id, false); continue; }
      if (!node || node.id !== id || !['ACTIVE', 'DRAFT', 'ARCHIVED', 'UNLISTED'].includes(node.status) || !('onlineStoreUrl' in node)) {
        throw new Error('unexpected Shopify product status or identity');
      }
      let online = false;
      if (node.onlineStoreUrl !== null) {
        if (typeof node.onlineStoreUrl !== 'string') throw new Error('invalid Online Store URL');
        online = new URL(node.onlineStoreUrl).protocol === 'https:';
      }
      seen.set(id, node.status === 'ACTIVE' && online);
    }
  }
  if (seen.size !== expected.size) throw new Error('catalogue review incomplete');
  return [...seen].sort(([a],[b]) => a.localeCompare(b)).map(([id, eligible]) => ({id, eligible}));
}

export function buildPublicationReviewSql(review) {
  if (!Array.isArray(review) || !review.length || review.some(r => !productGid.test(r?.id ?? '') || typeof r.eligible !== 'boolean') || new Set(review.map(r => r.id)).size !== review.length) {
    throw new Error('invalid publication review');
  }
  // IDs are restricted to digits and a fixed prefix; only literal booleans are
  // emitted. This SQL is for the trusted, server-side reconciliation runner.
  // The actual catalogue population must still match the reviewed set at write
  // time. The transaction may be retried only after a fresh Shopify review.
  const values = review.map(({id, eligible}) => `('${id}', ${eligible ? 'true' : 'false'})`).join(',\n');
  return `BEGIN;
SET LOCAL lock_timeout = '4s';
LOCK TABLE public.storefront_product_content IN SHARE MODE;
LOCK TABLE private.storefront_product_publications IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE publication_review(product_gid text PRIMARY KEY, eligible boolean NOT NULL) ON COMMIT DROP;
INSERT INTO publication_review VALUES ${values};
DO $review$
BEGIN
  IF EXISTS ((SELECT product_gid FROM publication_review EXCEPT SELECT product_gid FROM public.storefront_product_content)
    UNION ALL (SELECT product_gid FROM public.storefront_product_content EXCEPT SELECT product_gid FROM publication_review)) THEN
    RAISE EXCEPTION 'Catalog changed; rescan';
  END IF;
END
$review$;
INSERT INTO private.storefront_product_publications(product_gid)
  SELECT product_gid FROM publication_review WHERE eligible ON CONFLICT(product_gid) DO NOTHING;
DELETE FROM private.storefront_product_publications p USING publication_review v WHERE p.product_gid=v.product_gid AND NOT v.eligible;
COMMIT;`;
}
