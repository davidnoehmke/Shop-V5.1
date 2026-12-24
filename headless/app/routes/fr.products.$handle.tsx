import {Link, redirect, useLoaderData} from 'react-router';
import type {Route} from './+types/fr.products.$handle';
import {CartForm, Money, getSelectedProductOptions, getProductOptions} from '@shopify/hydrogen';
import {PRODUCT_QUERY, PILOT_VARIANT_QUERY} from '~/lib/product-queries';
import {readProductLanguage} from '~/lib/product-language.server';
import {frenchPrimaryPath, hasDistinctProductTranslation, productPath, productSeoTags} from '~/lib/product-locale';
import {variantGid} from '~/lib/pilot-guards';

export const meta: Route.MetaFunction = ({data}) => {
  const product = data?.product;
  if (!product) return [{title: 'Produit | LEAFerservice'}, {name: 'robots', content: 'noindex,follow'}];
  return [
    {title: (product.seo?.title || product.title) + ' | LEAFerservice'},
    {name: 'description', content: (product.seo?.description || product.description).slice(0, 155)},
    ...productSeoTags({locale: 'fr', handle: product.handle}),
  ];
};

export async function loader({context, params, request}: Route.LoaderArgs) {
  const handle = params.handle;
  if (!handle) throw new Response('Produit introuvable', {status: 404});
  const variant = new URL(request.url).searchParams.get('variant');
  const variantId = variantGid(variant);
  let selectedOptions = getSelectedProductOptions(request);
  let matchingVariantProduct: string | null = null;

  if (variantId) {
    const {node} = await context.storefront.query(PILOT_VARIANT_QUERY, {variables: {id: variantId, language: 'FR'}});
    if (!node || !('selectedOptions' in node)) throw new Response('Variante introuvable', {status: 404});
    selectedOptions = node.selectedOptions;
    matchingVariantProduct = node.product.handle;
  }

  const {product} = await context.storefront.query(PRODUCT_QUERY, {
    variables: {handle, selectedOptions, language: 'FR'},
  });
  if (!product?.id || (matchingVariantProduct && matchingVariantProduct !== product.handle)) {
    throw new Response('Produit introuvable', {status: 404});
  }

  // This is a read of the same stable Shopify product ID in the primary market.
  // If translation retrieval fails or Shopify returned primary German content,
  // do not produce a misleading French 200 response.
  const primary = await readProductLanguage(context, product.id, 'DE');
  if (!primary) throw new Response('Traduction momentanément indisponible', {status: 503});
  if (!hasDistinctProductTranslation(product, primary)) {
    throw redirect(frenchPrimaryPath(primary.handle, variant), 302);
  }
  if (handle !== product.handle) {
    const target = new URL(request.url);
    target.pathname = productPath('fr', product.handle);
    throw redirect(target.pathname + target.search, 302);
  }

  return {product, primaryHandle: primary.handle};
}

export default function FrenchProduct() {
  const {product, primaryHandle} = useLoaderData<typeof loader>();
  const variant = product.selectedOrFirstAvailableVariant;
  const options = variant
    ? getProductOptions({...product, selectedOrFirstAvailableVariant: variant})
    : [];
  const photo = variant?.image ?? product.featuredImage;

  return (
    <div className="product-page" lang="fr">
      <nav className="breadcrumbs" aria-label="Navigation">
        <ol>
          <li><Link to="/">LEAFerservice – Boutique allemande</Link></li>
          <li><Link to="/en" lang="en">English shop</Link></li>
          <li><Link to={productPath('de', primaryHandle)}>Fiche originale (allemand)</Link></li>
        </ol>
      </nav>
      <p className="page-eyebrow">Version française en cours de vérification</p>
      <p className="page-lead">La traduction de cette fiche peut ne pas inclure les dernières modifications.
        Consultez la version allemande pour les informations originales et actuelles.
        Le panier et le paiement ne disposent pas encore d’une interface française complète.</p>
      <div className="product" data-product-id={product.id} data-variant-id={variant?.id}>
        <div className="product-media-column">
          {photo?.url
            ? <div className="product-image"><img src={photo.url} alt={product.title} width={photo.width || 800} height={photo.height || 800} /></div>
            : <p>Photo du produit indisponible</p>}
        </div>
        <div className="product-main">
          {product.vendor ? <p className="page-eyebrow">{product.vendor}</p> : null}
          <h1>{product.title}</h1>
          {variant?.price ? <div className="product-price"><Money data={variant.price} /></div> : null}
          <div className="product-form">
            {options.map(option => option.optionValues.length > 1 ? (
              <div className="product-options" key={option.name}>
                <h5>{option.name}</h5>
                <div className="product-options-grid">
                  {option.optionValues.map(value => value.exists ? (
                    <Link key={value.name} className="product-options-item"
                      aria-current={value.selected ? 'true' : undefined}
                      to={productPath('fr', value.handle) + '?' + value.variantUriQuery}
                      replace preventScrollReset>{value.name}</Link>
                  ) : <span key={value.name}>{value.name}</span>)}
                </div>
              </div>
            ) : null)}
            {variant?.availableForSale ? (
              <CartForm route="/cart" action={CartForm.ACTIONS.LinesAdd}
                inputs={{lines: [{merchandiseId: variant.id, quantity: 1}]}}>
                {(fetcher) => <>
                  <input type="hidden" name="redirectTo" value="/cart" />
                  <button type="submit" disabled={fetcher.state !== 'idle'} aria-busy={fetcher.state !== 'idle'}>
                    Ajouter au panier (interface allemande)
                  </button>
                  {fetcher.data?.errors?.length ? <p role="alert">Impossible d’ajouter ce produit. Vérifiez la variante sélectionnée.</p> : null}
                </>}
              </CartForm>
            ) : <p>Actuellement indisponible</p>}
            <Link to="/cart">Voir le panier (allemand)</Link>
          </div>
          <div className="product-information">
            <details open>
              <summary>Détails du produit</summary>
              <div className="product-description rich-text" dangerouslySetInnerHTML={{__html: product.descriptionHtml}} />
            </details>
          </div>
        </div>
      </div>
      <nav aria-label="Informations commerciales">
        <Link to="/policies/privacy-policy">Confidentialité (allemand)</Link>{' · '}
        <Link to="/policies/terms-of-service">Conditions (allemand)</Link>{' · '}
        <Link to="/pages/versandrichtlinie">Livraison (allemand)</Link>{' · '}
        <Link to="/pages/impressum">Mentions légales (allemand)</Link>
      </nav>
    </div>
  );
}
