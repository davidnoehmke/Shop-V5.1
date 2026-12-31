/** Storefront article handles are not unique across blogs. Generate published
 * article URLs from the actual blog association, not the generic sitemap handle. */
export const ARTICLE_SITEMAP_QUERY = `#graphql
  query LeafArticleSitemap($first: Int!, $after: String, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    articles(first: $first, after: $after) {
      nodes { handle publishedAt blog { handle } }
      pageInfo { hasNextPage endCursor }
    }
  }
` as const;

type ArticleNode = {handle: string; publishedAt: string; blog: {handle: string}};
type ArticlePage = {nodes: ArticleNode[]; pageInfo: {hasNextPage: boolean; endCursor?: string | null}};
const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function publishedArticleSitemap(
  origin: string,
  read: (after: string | null) => Promise<ArticlePage>,
): Promise<Response> {
  const urls = new Set<string>();
  const seen = new Set<string>();
  let after: string | null = null;
  for (let page = 0; page < 50; page++) {
    const result = await read(after);
    if (!Array.isArray(result.nodes) || !result.pageInfo) throw new Error('Article sitemap response incomplete');
    for (const article of result.nodes) {
      if (!article.handle || !article.blog?.handle || !Number.isFinite(Date.parse(article.publishedAt)) || Date.parse(article.publishedAt) > Date.now()) continue;
      const path = '/blogs/' + encodeURIComponent(article.blog.handle) + '/' + encodeURIComponent(article.handle);
      urls.add(new URL(path, origin).href);
    }
    if (!result.pageInfo.hasNextPage) {
      const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + [...urls].sort().map(url => `  <url><loc>${xml(url)}</loc></url>`).join('\n') + '\n</urlset>';
      return new Response(body, {headers: {'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'max-age=3600'}});
    }
    const cursor = result.pageInfo.endCursor;
    if (!cursor || seen.has(cursor)) throw new Error('Article sitemap cursor did not advance');
    seen.add(cursor);
    after = cursor;
  }
  throw new Error('Article sitemap exceeded pagination safety bound');
}
