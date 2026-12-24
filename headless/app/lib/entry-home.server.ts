import type {LoaderFunctionArgs} from 'react-router';
import type {EntryImage, EntryProduct, EntryStory} from '~/components/LeafEntryGateway';

// Match React Router's augmented context, rather than narrowing to the factory's locale.
type HomepageContext = Pick<LoaderFunctionArgs['context'], 'storefront'>;

type HomepageQuery = {
  collection: {
    id: string; title: string; description: string;
    image?: EntryImage | null;
    products: {nodes: EntryProduct[]};
  } | null;
};
type LightingQuery = {
  sunlite: EntryProduct | null;
  flexia: EntryProduct | null;
  sansi: EntryProduct | null;
};
type JournalQuery = {
  blogs: {nodes: Array<{
    handle: string;
    articles: {nodes: Array<Omit<EntryStory, 'blogHandle'>>};
  }>};
};

export async function loadEntryHomepage(context: HomepageContext) {
  const [homepage, journal, lighting] = await Promise.all([
    context.storefront.query<HomepageQuery>(HOMEPAGE_QUERY, {cache: context.storefront.CacheShort()}),
    context.storefront.query<JournalQuery>(ENTRY_JOURNAL_QUERY, {cache: context.storefront.CacheShort()}).catch(() => {
      // A missing content scope must not take the commerce homepage offline.
      console.warn('Entry gateway: journal preview unavailable');
      return null;
    }),
    context.storefront.query<LightingQuery>(ENTRY_LIGHTING_QUERY, {cache: context.storefront.CacheShort()}).catch(() => {
      console.warn('Entry gateway: lighting highlights unavailable');
      return null;
    }),
  ]);
  const stories: EntryStory[] = (journal?.blogs.nodes ?? [])
    .filter((blog) => blog.handle !== 'live-labs')
    .flatMap((blog) => blog.articles.nodes.map((article) => ({...article, blogHandle: blog.handle})))
    .slice(0, 3);
  return {
    substrateCollection: homepage.collection,
    lightingProducts: [lighting?.sunlite, lighting?.flexia, lighting?.sansi].filter((product): product is EntryProduct => Boolean(product)),
    stories,
    heroImage: stories.find((story) => story.image)?.image ?? homepage.collection?.image ?? homepage.collection?.products.nodes[0]?.featuredImage ?? null,
  };
}

const HOMEPAGE_QUERY = `#graphql
  query LeafHomepage($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    collection(handle: "substratwelt-pflanzsubstrate-mischungen-zusatze") {
      id title description
      image { id url altText width height }
      products(first: 6) {
        nodes {
          id title handle vendor
          featuredImage { id url altText width height }
          priceRange { minVariantPrice { amount currencyCode } }
        }
      }
    }
  }
` as const;

const ENTRY_JOURNAL_QUERY = `#graphql
  query EntryJournal($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    blogs(first: 6) {
      nodes {
        handle
        articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
          nodes {
            id title handle excerpt(truncateAt: 180)
            image { id url altText width height }
          }
        }
      }
    }
  }
` as const;

const ENTRY_LIGHTING_QUERY = `#graphql
  query EntryLighting($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    sunlite: product(handle: "venso-sunlite-xl-25w-led-pflanzenlampe") { ...EntryLightingProduct }
    flexia: product(handle: "venso-grow-light-flexia-12w-pflanzenlampe-mit-klemme") { ...EntryLightingProduct }
    sansi: product(handle: "sansi-br30-36w-led-pflanzenlampe-e27-vollspektrum") { ...EntryLightingProduct }
  }
  fragment EntryLightingProduct on Product {
    id title handle vendor
    featuredImage { id url altText width height }
    priceRange { minVariantPrice { amount currencyCode } }
  }
` as const;
