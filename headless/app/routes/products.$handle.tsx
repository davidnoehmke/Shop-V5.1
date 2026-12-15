import {useState} from 'react';
import {useLoaderData} from 'react-router';
import type {Route} from './+types/products.$handle';
import {
  getSelectedProductOptions,
  Analytics,
  useOptimisticVariant,
  getProductOptions,
  getAdjacentAndFirstAvailableVariants,
  useSelectedOptionInUrlParam,
} from '@shopify/hydrogen';
import {ProductPrice} from '~/components/ProductPrice';
import {ProductImage} from '~/components/ProductImage';
import {ProductForm} from '~/components/ProductForm';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {variantGid} from '~/lib/pilot-guards';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';

export const meta: Route.MetaFunction = ({data}) => {
  const product = data?.product;
  const description = product?.seo?.description || product?.description;

  return [
    {title: `${product?.seo?.title || product?.title || 'Produkt'} | LEAFerservice`},
    ...(description
      ? [
          {
            name: 'description',
            content: description.slice(0, 155),
          },
        ]
      : []),
    {
      rel: 'canonical',
      href: `/products/${product?.handle}`,
    },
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

  if (!handle) {
    throw new Error('Expected product handle to be defined');
  }

  let selectedOptions = getSelectedProductOptions(request);
  const variantId = variantGid(new URL(request.url).searchParams.get('variant'));
  if (variantId) {
    const {node} = await storefront.query(PILOT_VARIANT_QUERY, {variables: {id: variantId}});
    if (!node || !('selectedOptions' in node) || node.product.handle !== handle) {
      throw new Response('Variante nicht gefunden', {status: 404});
    }
    selectedOptions = node.selectedOptions;
  }
  const {product} = await storefront.query(PRODUCT_QUERY, {
    variables: {handle, selectedOptions},
  });

  if (!product?.id) {
    throw new Response(null, {status: 404});
  }

  redirectIfHandleIsLocalized(request, {handle, data: product});

  const gallery = await storefront.query<{product: {images: {nodes: Array<{id: string; url: string; altText: string | null; width: number | null; height: number | null}>}} | null}>(PRODUCT_GALLERY_QUERY, {variables: {handle}}).catch(() => null);
  return {product, gallery: gallery?.product?.images.nodes ?? []};
}

function loadDeferredData(_args: Route.LoaderArgs) {
  return {};
}

export default function Product() {
  const {product, gallery} = useLoaderData<typeof loader>();
  const [choice, setChoice] = useState<{variant: string; url: string} | null>(null);

  const selectedVariant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );

  useSelectedOptionInUrlParam(selectedVariant.selectedOptions);

  const productOptions = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: selectedVariant,
  });

  const collection = product.collections.nodes[0] ?? null;
  const eyebrow = [product.vendor, product.productType]
    .filter(Boolean)
    .join(' · ');

  const chosen = choice?.variant === selectedVariant?.id ? gallery.find(image => image.url === choice.url) : undefined;
  return (
    <div className="page-shell product-page">
      <Breadcrumbs
        items={[
          {label: 'Start', to: '/'},
          {label: 'Sortiment', to: '/collections'},
          ...(collection
            ? [
                {
                  label: collection.title,
                  to: `/collections/${collection.handle}`,
                },
              ]
            : []),
          {label: product.title},
        ]}
      />

      <div className="product" data-product-id={product.id} data-variant-id={selectedVariant?.id}>
        <div className="product-media-column">
          <ProductImage image={chosen ? null : selectedVariant?.image} fallbackImage={chosen ?? product.featuredImage} locale="de" />
          {gallery.length > 1 && <div aria-label="Weitere Produktbilder" style={{display:"flex",gap:".5rem",overflowX:"auto",padding:".5rem 0"}}>{gallery.map(image => <button type="button" key={image.id} aria-label={image.altText || `Produktbild ${gallery.indexOf(image)+1}`} aria-pressed={(chosen?.url ?? selectedVariant?.image?.url ?? product.featuredImage?.url) === image.url} onClick={() => setChoice({variant:selectedVariant?.id ?? "",url:image.url})} style={{flex:"0 0 72px",height:72,padding:3,border:"1px solid currentColor",borderRadius:8,background:"transparent"}}><img src={image.url} alt="" loading="lazy" style={{width:"100%",height:"100%",objectFit:"contain"}} /></button>)}</div>}
        </div>

        <div className="product-main">
          {eyebrow ? <p className="page-eyebrow">{eyebrow}</p> : null}
          <h1>{product.title}</h1>
          {product.description ? <p className="leaf-product-lead">{product.description.length>160 ? product.description.slice(0,157).trimEnd()+'…' : product.description}</p> : null}

          <div className="product-price-block">
            <ProductPrice
              price={selectedVariant?.price}
              compareAtPrice={selectedVariant?.compareAtPrice}
            />
          </div>

          <p className="leaf-product-availability" role="status">{selectedVariant?.availableForSale ? "Online bestellbar" : "Derzeit nicht verfügbar"}</p>
          <div className="product-purchase">
            <ProductForm
              productOptions={productOptions}
              selectedVariant={selectedVariant}
            />
          </div>

          <p className="leaf-product-shipping"><a href="/policies/shipping-policy">Versandkosten und Lieferbedingungen</a></p>
          <div className="product-information">
            <details>
              <summary>Produktdetails</summary>
              <div
                className="product-description rich-text"
                dangerouslySetInnerHTML={{__html: product.descriptionHtml}}
              />
            </details>

            <details>
              <summary>Einordnung</summary>
              <dl className="product-facts">
                {product.productType ? (
                  <>
                    <dt>Produktart</dt>
                    <dd>{product.productType}</dd>
                  </>
                ) : null}
                {product.vendor ? (
                  <>
                    <dt>Marke</dt>
                    <dd>{product.vendor}</dd>
                  </>
                ) : null}
                {selectedVariant?.sku ? (
                  <>
                    <dt>SKU</dt>
                    <dd>{selectedVariant.sku}</dd>
                  </>
                ) : null}
              </dl>
            </details>
          </div>
        </div>

        <Analytics.ProductView
          data={{
            products: [
              {
                id: product.id,
                title: product.title,
                price: selectedVariant?.price.amount || '0',
                vendor: product.vendor,
                variantId: selectedVariant?.id || '',
                variantTitle: selectedVariant?.title || '',
                quantity: 1,
              },
            ],
          }}
        />
      </div>
    </div>
  );
}

const PRODUCT_VARIANT_FRAGMENT = `#graphql
  fragment ProductVariant on ProductVariant {
    availableForSale
    compareAtPrice {
      amount
      currencyCode
    }
    id
    image {
      __typename
      id
      url
      altText
      width
      height
    }
    price {
      amount
      currencyCode
    }
    product {
      title
      handle
    }
    selectedOptions {
      name
      value
    }
    sku
    title
    unitPrice {
      amount
      currencyCode
    }
  }
` as const;

const PRODUCT_FRAGMENT = `#graphql
  fragment Product on Product {
    id
    title
    vendor
    productType
    handle
    descriptionHtml
    description
    featuredImage { id url altText width height }
    collections(first: 1) {
      nodes {
        id
        title
        handle
      }
    }
    encodedVariantExistence
    encodedVariantAvailability
    options {
      name
      optionValues {
        name
        firstSelectableVariant {
          ...ProductVariant
        }
        swatch {
          color
          image {
            previewImage {
              url
            }
          }
        }
      }
    }
    selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
      ...ProductVariant
    }
    adjacentVariants (selectedOptions: $selectedOptions) {
      ...ProductVariant
    }
    seo {
      description
      title
    }
  }
  ${PRODUCT_VARIANT_FRAGMENT}
` as const;

const PRODUCT_QUERY = `#graphql
  query Product(
    $country: CountryCode
    $handle: String!
    $language: LanguageCode
    $selectedOptions: [SelectedOptionInput!]!
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...Product
    }
  }
  ${PRODUCT_FRAGMENT}
` as const;


const PILOT_VARIANT_QUERY = `#graphql
  query PilotVariant($id: ID!, $country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    node(id: $id) {
      ... on ProductVariant { id selectedOptions { name value } product { handle } }
    }
  }
` as const;

const PRODUCT_GALLERY_QUERY = `#graphql
  query ProductGallery($handle: String!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) { images(first: 8) { nodes { id url altText width height } } }
  }
` as const;
