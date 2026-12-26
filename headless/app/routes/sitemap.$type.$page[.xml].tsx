import type {Route} from './+types/sitemap.$type.$page[.xml]';
import {getSitemap} from '@shopify/hydrogen';
import {ARTICLE_SITEMAP_QUERY, publishedArticleSitemap} from '~/lib/article-sitemap.server';

export async function loader({
  request,
  params,
  context: {storefront},
}: Route.LoaderArgs) {
  if (params.type === 'articles') {
    if (params.page !== '1') throw new Response('Not found', {status: 404});
    return publishedArticleSitemap(new URL(request.url).origin, async (after) => {
      const result = await storefront.query(ARTICLE_SITEMAP_QUERY, {
        variables: {first: 100, after, country: 'DE', language: 'DE'},
        cache: storefront.CacheShort(),
      });
      return result.articles;
    });
  }
  if (!['products', 'pages', 'collections', 'blogs'].includes(params.type ?? '')) {
    throw new Response('Not found', {status: 404});
  }
  const response = await getSitemap({
    storefront,
    request,
    params,
    // The full storefront is currently DE/EN, but not every resource has a
    // verified English equivalent. Do not blanket-publish locale-prefixed URLs.
    locales: [],
    getLink: ({type, baseUrl, handle}) => `${baseUrl}/${type}/${handle}`,
  });

  response.headers.set('Cache-Control', `max-age=${60 * 60 * 24}`);

  return response;
}

