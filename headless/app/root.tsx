import {Suspense} from 'react';
import {explorerUrl, isShopLearningPath} from '~/lib/nature-navigation';
import {relatedStations} from '~/lib/nature-explorer.server';
import {Analytics, getShopAnalytics, useNonce} from '@shopify/hydrogen';
import {
  Outlet,
  Await, Link, useLocation,
  useRouteError,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import type {Route} from './+types/root';
import favicon from '~/assets/favicon.svg';
import {FOOTER_QUERY, HEADER_QUERY} from '~/lib/fragments';
import paletteStyles from '~/styles/palette.css?url';
import resetStyles from '~/styles/reset.css?url';
import appStyles from '~/styles/app.css?url';
import enterpriseMobileStyles from '~/styles/enterprise-mobile.css?url';
import {PageLayout} from './components/PageLayout';
import {LeafAssistant} from './components/LeafAssistant';
import {conversationPath} from './lib/assistant-conversation';
import {resolveCommerceAdapter} from './lib/commerce/adapter';
import {SpeedInsights} from '@vercel/speed-insights/react';
import {Analytics as VercelAnalytics} from '@vercel/analytics/react';

export type RootLoader = typeof loader;

/**
 * This is important to avoid re-fetching root queries on sub-navigations
 */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  currentUrl,
  nextUrl,
}) => {
  // revalidate when a mutation is performed e.g add to cart, login...
  if (formMethod && formMethod !== 'GET') return true;

  const isEnglishPath = (url: URL) => /^\/en(?:\/|$)/.test(url.pathname);
  if (isEnglishPath(currentUrl) !== isEnglishPath(nextUrl)) return true;

  if (currentUrl.pathname !== nextUrl.pathname && isShopLearningPath(nextUrl.pathname.replace(/^\/en(?=\/)/, ''))) return true;

  // revalidate when manually revalidating via useRevalidator
  if (currentUrl.toString() === nextUrl.toString()) return true;

  // Defaulting to no revalidation for root loader data to improve performance.
  // When using this feature, you risk your UI getting out of sync with your server.
  // Use with caution. If you are uncomfortable with this optimization, update the
  // line below to `return defaultShouldRevalidate` instead.
  // For more details see: https://remix.run/docs/en/main/route/should-revalidate
  return false;
};

/**
 * The main and reset stylesheets are added in the Layout component
 * to prevent a bug in development HMR updates.
 *
 * This avoids the "failed to execute 'insertBefore' on 'Node'" error
 * that occurs after editing and navigating to another page.
 *
 * It's a temporary fix until the issue is resolved.
 * https://github.com/remix-run/remix/issues/9242
 */
export function links() {
  return [
    {
      rel: 'preconnect',
      href: 'https://cdn.shopify.com',
    },
    {
      rel: 'preconnect',
      href: 'https://shop.app',
    },
    {rel: 'icon', type: 'image/svg+xml', href: favicon},
  ];
}

export async function loader(args: Route.LoaderArgs) {
  // Start fetching non-critical data without blocking time to first byte
  const deferredData = loadDeferredData(args);
  const path = new URL(args.request.url).pathname;
  const learningPath = path.replace(/^\/en(?=\/)/, '');
  const natureLinks = isShopLearningPath(learningPath) ? relatedStations(args.context.env, learningPath) : [];

  // Await the critical data required to render initial state of the page
  const criticalData = await loadCriticalData(args);

  const {storefront, env} = args.context;

  return {
    ...deferredData,
    natureLinks,
    naturePath: path,
    ...criticalData,
    publicStoreDomain: env.PUBLIC_STORE_DOMAIN,
    commerceAdapter: resolveCommerceAdapter(env.COMMERCE_ADAPTER),
    shop: getShopAnalytics({
      storefront,
      publicStorefrontId: env.PUBLIC_STOREFRONT_ID,
    }),
    consent: {
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN,
      storefrontAccessToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      withPrivacyBanner: true,
      // localize the privacy banner
      country: args.context.storefront.i18n.country,
      language: args.context.storefront.i18n.language,
    },
  };
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context}: Route.LoaderArgs) {
  const {storefront} = context;

  const [header] = await Promise.all([
    storefront.query(HEADER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        headerMenuHandle: 'main-menu', // Adjust to your header menu handle
      },
    }),
    // Add other queries here, so that they are loaded in parallel
  ]);

  return {header};
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, the page should still 200.
 * Make sure to not throw any errors here, as it will cause the page to 500.
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  const {storefront, customerAccount, cart} = context;

  // defer the footer query (below the fold)
  const footer = storefront
    .query(FOOTER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        footerMenuHandle: 'footer', // Adjust to your footer menu handle
      },
    })
    .catch((error: Error) => {
      // Log query errors, but don't throw them so the page can still render
      console.error(error);
      return null;
    });
  return {
    cart: cart.get(),
    isLoggedIn: customerAccount.isLoggedIn(),
    footer,
  };
}

export function Layout({children}: {children?: React.ReactNode}) {
  const nonce = useNonce();
  const data = useRouteLoaderData<RootLoader>('root');
  const language = data?.consent.language?.toLowerCase() === 'en' ? 'en' : 'de';

  return (
    <html lang={language}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="stylesheet" href={paletteStyles}></link>
        <link rel="stylesheet" href={resetStyles}></link>
        <link rel="stylesheet" href={appStyles}></link>
        <link rel="stylesheet" href={enterpriseMobileStyles}></link>
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <SpeedInsights />
        <VercelAnalytics />
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const {pathname} = useLocation();
  const data = useRouteLoaderData<RootLoader>('root');

  const nature = /^\/pages\/nature-(?:explorer|globe)\/?$/.test(pathname.replace(/^\/en(?=\/)/, ''));
  const content = nature
    ? <main className="nature-shell"><Outlet /></main>
    : data ? (
      <Analytics.Provider cart={data.cart} shop={data.shop} consent={data.consent}>
        <PageLayout {...data}>
          <Outlet />
          {data.naturePath === pathname && isShopLearningPath(pathname.replace(/^\/en(?=\/)/, '')) && (
            <Suspense fallback={null}>
              <Await resolve={data.natureLinks}>
                {(items) => items.length ? <nav className="page-shell" aria-label={pathname.startsWith('/en/') ? 'Habitat guide' : 'Standortwissen'}>
                  <h2>{pathname.startsWith('/en/') ? 'In the natural habitat' : 'Im natürlichen Lebensraum'}</h2>
                  <ul>{items.map(s => <li key={s.slug}><Link to={explorerUrl(pathname.startsWith('/en/'), s.region_slug, s.slug)}>{pathname.startsWith('/en/') && s.title_en || s.title_de}</Link></li>)}</ul>
                </nav> : null}
              </Await>
            </Suspense>
          )}
        </PageLayout>
      </Analytics.Provider>
    ) : <Outlet />;

  return (
    <>
      {content}
      {conversationPath(pathname) !== null && <LeafAssistant />}
    </>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  let errorMessage = 'Unknown error';
  let errorStatus = 500;

  if (isRouteErrorResponse(error)) {
    errorMessage = error?.data?.message ?? error.data;
    errorStatus = error.status;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  return (
    <div className="route-error">
      <h1>Oops</h1>
      <h2>{errorStatus}</h2>
      {errorMessage && (
        <fieldset>
          <pre>{errorMessage}</pre>
        </fieldset>
      )}
    </div>
  );
}


