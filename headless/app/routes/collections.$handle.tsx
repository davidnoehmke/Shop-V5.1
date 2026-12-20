import {redirect, useLoaderData, useLocation} from 'react-router';
import {localizedPath} from '~/lib/locale-path';
import type {Route} from './+types/collections.$handle';
import {getPaginationVariables, Analytics} from '@shopify/hydrogen';
import {PaginatedResourceSection} from '~/components/PaginatedResourceSection';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {ProductItem} from '~/components/ProductItem';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {prepareBlogContent} from '~/lib/blog-content.server';
import {planterSeo, isPlanterCollection} from '~/lib/planter-seo';
import type {ProductItemFragment} from 'storefrontapi.generated';

export const meta: Route.MetaFunction = ({data}) => {
  if (data?.collection && isPlanterCollection(data.collection.handle)) {
    return planterSeo(data.collection);
  }
  const title = data?.collection.title ?? 'Kollektion';
  const description = data?.collection.description;

  return [
    {title: `${title} | LEAFerservice`},
    ...(description
      ? [{name: 'description', content: description.slice(0, 155)}]
      : []),
  ];
};

export async function loader(args: Route.LoaderArgs) {
  const deferredData = loadDeferredData(args);
  const criticalData = await loadCriticalData(args);

  return {...deferredData, ...criticalData};
}

async function loadCriticalData({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = context;
  const paginationVariables = getPaginationVariables(request, {
    pageBy: 12,
  });

  if (!handle) {
    throw redirect('/collections');
  }

  const {collection} = await storefront.query(COLLECTION_QUERY, {
    variables: {handle, ...paginationVariables},
  });

  if (!collection) {
    throw new Response(`Collection ${handle} not found`, {
      status: 404,
    });
  }

  redirectIfHandleIsLocalized(request, {handle, data: collection});

  const guideHtml = isPlanterCollection(collection.handle)
    ? prepareBlogContent(collection.descriptionHtml).html
    : null;
  return {collection, guideHtml};
}

function loadDeferredData({context}: Route.LoaderArgs) {
  return {};
}

export default function Collection() {
  const {collection, guideHtml} = useLoaderData<typeof loader>();
  const {pathname} = useLocation();
  const isEnglish = pathname === '/en' || pathname.startsWith('/en/');

  return (
    <div className="page-shell collection">
      <Breadcrumbs
        items={[
          {label: isEnglish ? 'Home' : 'Start', to: isEnglish ? '/en' : '/'},
          {label: isEnglish ? 'Collections' : 'Sortiment', to: localizedPath('/collections', pathname)},
          {label: collection.title},
        ]}
      />

      <header className="page-intro collection-intro">
        <div>
          <p className="page-eyebrow">{isEnglish ? 'Product world' : 'Produktwelt'}</p>
          <h1>{collection.title}</h1>
        </div>
        {collection.description ? (
          <p className="page-lead">{guideHtml ? (collection.seo.description || collection.description.slice(0, 155)) : collection.description}</p>
        ) : (
          <p className="page-lead">
            {isEnglish
              ? 'Discover matching products and combine them into a cohesive setup.'
              : 'Entdecke passende Produkte und kombiniere sie zu einem stimmigen Setup.'}
          </p>
        )}
      </header>

      <div className="section-divider" aria-hidden="true" />

      <section className="collection-products" aria-labelledby="collection-products-heading">
        <div className="section-heading-row">
          <div>
            <p className="page-eyebrow">{isEnglish ? 'Selection' : 'Auswahl'}</p>
            <h2 id="collection-products-heading">{isEnglish ? 'Products in this world' : 'Produkte in dieser Welt'}</h2>
          </div>
          <a className="text-link" href="#collection-products-grid">
            {isEnglish ? 'Jump to products ↓' : 'Direkt zur Auswahl ↓'}
          </a>
        </div>

        <div id="collection-products-grid">
          <PaginatedResourceSection<ProductItemFragment>
            connection={collection.products}
            resourcesClassName="products-grid"
          >
            {({node: product, index}) => (
              <ProductItem
                key={product.id}
                product={product}
                loading={index < 6 ? 'eager' : undefined}
              />
            )}
          </PaginatedResourceSection>
        </div>
      </section>

      {guideHtml ? (
        <section className="content-page__body" aria-label={isEnglish ? 'Planter buying guide' : 'Pflanzgefäß-Kaufberatung'} dangerouslySetInnerHTML={{__html: guideHtml}} />
      ) : null}

      <Analytics.CollectionView
        data={{
          collection: {
            id: collection.id,
            handle: collection.handle,
          },
        }}
      />
    </div>
  );
}

const PRODUCT_ITEM_FRAGMENT = `#graphql
  fragment MoneyProductItem on MoneyV2 {
    amount
    currencyCode
  }
  fragment ProductItem on Product {
    id
    handle
    title
    vendor
    featuredImage {
      id
      altText
      url
      width
      height
    }
    priceRange {
      minVariantPrice {
        ...MoneyProductItem
      }
      maxVariantPrice {
        ...MoneyProductItem
      }
    }
  }
` as const;

const COLLECTION_QUERY = `#graphql
  ${PRODUCT_ITEM_FRAGMENT}
  query Collection(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      handle
      title
      description
      descriptionHtml
      seo {
        title
        description
      }
      products(
        first: $first,
        last: $last,
        before: $startCursor,
        after: $endCursor
      ) {
        nodes {
          ...ProductItem
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  }
` as const;

