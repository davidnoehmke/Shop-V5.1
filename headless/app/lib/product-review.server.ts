import type {LoaderFunctionArgs} from 'react-router';
import {parseProductReview} from './product-schema';

type ReviewContext = Pick<LoaderFunctionArgs['context'], 'storefront'>;
type ReviewResult = {
  product: {
    reviewRating?: {value: string} | null;
    reviewCount?: {value: string} | null;
  } | null;
};

// Shopify Admin verified both standard definitions as PUBLIC_READ.
// App-specific Loox metafields are not a second source for this storefront.
export async function loadProductReviewSummary(context: ReviewContext, handle: string) {
  try {
    const result = await context.storefront.query<ReviewResult>(PRODUCT_REVIEW_QUERY, {
      variables: {handle},
      cache: context.storefront.CacheShort(),
    });
    return parseProductReview(result.product?.reviewRating, result.product?.reviewCount);
  } catch {
    // A missing/unavailable metadata field must never prevent buying a product.
    return null;
  }
}

const PRODUCT_REVIEW_QUERY = `#graphql
  query ProductReviewSummary($handle: String!, $country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      reviewRating: metafield(namespace: "reviews", key: "rating") { value }
      reviewCount: metafield(namespace: "reviews", key: "rating_count") { value }
    }
  }
` as const;
