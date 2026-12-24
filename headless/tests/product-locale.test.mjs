import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {storefrontRouteLocale, hasDistinctProductTranslation, productPath, productSeoTags, frenchPrimaryPath} from '../app/lib/product-locale.ts';

const primary = {id: 'gid://shopify/Product/123', handle: 'kakteen', title: 'Kakteen', descriptionHtml: '<p>Substrat für Kakteen und Sukkulenten.</p>'};
const english = {...primary, handle: 'cactus', title: 'Cactus', descriptionHtml: '<p>Substrate for cacti and succulents.</p>'};
const french = {...primary, handle: 'cactees', title: 'Cactées', descriptionHtml: '<p>Substrat pour les cactus et les plantes grasses.</p>'};

test('routing selects FR only for the supported French product route', () => {
  assert.equal(storefrontRouteLocale('/fr/products/cactees'), 'fr');
  assert.equal(storefrontRouteLocale('/fr/products/cactees/'), 'fr');
  assert.equal(storefrontRouteLocale('/fr/blogs/test'), 'de');
  assert.equal(storefrontRouteLocale('/zh/products/test'), 'de');
  assert.equal(storefrontRouteLocale('/en/products/cactus'), 'en');
  assert.equal(storefrontRouteLocale('/products/kakteen'), 'de');
});

test('same stable product ID and distinct non-empty body required', () => {
  assert.equal(hasDistinctProductTranslation(french, primary), true);
  assert.equal(hasDistinctProductTranslation({...french, id: 'gid://shopify/Product/456'}, primary), false);
  assert.equal(hasDistinctProductTranslation({...french, descriptionHtml: '<div>  Substrat  für Kakteen und Sukkulenten. </div>'}, primary), false);
  assert.equal(hasDistinctProductTranslation({...french, descriptionHtml: ''}, primary), false);
  assert.equal(hasDistinctProductTranslation(french, null), false);
});

test('FR provisional product must never be indexable or an advertised alternate', () => {
  const tags = productSeoTags({locale: 'fr', handle: french.handle, primaryHandle: primary.handle, englishHandle: english.handle, verifiedEnglish: true});
  assert.deepEqual(tags, [
    {tagName: 'link', rel: 'canonical', href: 'https://leaferservice.com/fr/products/cactees'},
    {name: 'robots', content: 'noindex,follow'},
  ]);
});

test('valid DE/EN product alternates are reciprocal and absolute', () => {
  const de = productSeoTags({locale: 'de', handle: primary.handle, primaryHandle: primary.handle, englishHandle: english.handle, verifiedEnglish: true});
  const en = productSeoTags({locale: 'en', handle: english.handle, primaryHandle: primary.handle, englishHandle: english.handle, verifiedEnglish: true});
  assert.equal(de[0].href, 'https://leaferservice.com/products/kakteen');
  assert.equal(en[0].href, 'https://leaferservice.com/en/products/cactus');
  assert.ok(de.every(x => x.tagName === 'link'));
  assert.deepEqual(de.slice(1), en.slice(1));
  assert.deepEqual(de.slice(1).map(x => x.hrefLang), ['de','en']);
});

test('unverified English fallback safely targets DE without false hreflang', () => {
  const tags = productSeoTags({locale: 'en', handle: english.handle, primaryHandle: primary.handle});
  assert.deepEqual(tags, [
    {tagName: 'link', rel: 'canonical', href: 'https://leaferservice.com/products/kakteen'},
    {name: 'robots', content: 'noindex,follow'},
  ]);
  assert.equal(productSeoTags({locale:'de',handle:primary.handle}).length, 1);
});

test('FR fallback redirects only a safe localized product path and valid numeric variant', () => {
  assert.equal(frenchPrimaryPath('kakteen', '123456'), '/products/kakteen?variant=123456');
  assert.equal(frenchPrimaryPath('kakteen', '//evil.example'), '/products/kakteen');
  assert.equal(productPath('fr', 'a/b'), '/fr/products/a%2Fb');
});

test('sitemap does not expose guessed country/locale URLs', () => {
  const route=readFileSync(new URL('../app/routes/sitemap.$type.$page[.xml].tsx', import.meta.url), 'utf8');
  assert.match(route,/locales: \[\]/);
  assert.doesNotMatch(route,/EN-US|EN-CA|FR-CA/);
});
