import type {LoaderFunctionArgs} from 'react-router';

type ProductLanguage = {id: string; handle: string; title: string; descriptionHtml: string};
type ProductLanguageQuery = {node: ProductLanguage | null};

const PRODUCT_LANGUAGE_QUERY = `#graphql
  query LeafProductLanguage($id: ID!, $country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    node(id: $id) {
      ... on Product { id handle title descriptionHtml }
    }
  }
` as const;

export async function readProductLanguage(
  context: LoaderFunctionArgs['context'],
  id: string,
  language: 'DE' | 'EN',
): Promise<ProductLanguage | null> {
  try {
    const {node} = await context.storefront.query<ProductLanguageQuery>(PRODUCT_LANGUAGE_QUERY, {
      variables: {id, language},
      cache: context.storefront.CacheShort(),
    });
    return node?.id === id && node.handle && node.title ? node : null;
  } catch {
    // Missing translations or a temporarily unavailable secondary locale must not
    // break the product purchase route or generate unverified alternates.
    return null;
  }
}
