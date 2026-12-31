import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {buildProductSchema, parseProductReview, productCanonicalLink, productSeoTitle, serializeProductSchema} from '../app/lib/product-schema.ts';

const rating = (value='5.0', scale_min='1.0',scale_max='5.0') => ({value: JSON.stringify({value,scale_min,scale_max})});
const count = value => ({value: String(value)});
const product = {
  title:'Venso SUNLiTE XL 25W LED-Pflanzenlampe',
  handle:'venso-sunlite-xl-25w-led-pflanzenlampe',
  vendor:'Venso EcoSolutions GmbH',
  description:'25 Watt, original product.',
  featuredImage:{url:'https://leaferservice.com/cdn/shop/files/real-product.jpg'},
};
const variant = {
  id:'gid://shopify/ProductVariant/56319908315521',
  sku:'E504199', availableForSale:true, price:{amount:'110.00',currencyCode:'EUR'},
  image:null,
};

test('DE and EN have a single Product object, actual brand and canonical; variant price and URLs are preserved',()=>{
  const review = parseProductReview(rating(), count(3));
  for (const locale of ['de','en']) {
    const s = buildProductSchema(product, variant, locale, product.title, review);
    const url = 'https://leaferservice.com'+(locale==='en'?'/en':'')+'/products/'+product.handle;
    assert.equal(s['@type'],'Product');
    assert.equal(s['@id'],url+'#product');
    assert.equal(s.url,url);
    assert.deepEqual(s.brand,{'@type':'Brand',name:product.vendor});
    assert.equal(s.offers.price,'110.00');
    assert.equal(s.offers.url,url+'?variant=56319908315521');
    assert.equal(s.offers.priceCurrency,'EUR');
    assert.equal(s.offers.availability,'https://schema.org/InStock');
    assert.equal(s.aggregateRating.reviewCount,3);
    assert.equal(s.aggregateRating.ratingValue,5);
    assert.equal((serializeProductSchema(s).match(/"aggregateRating":/g)||[]).length,1);
    assert.equal((serializeProductSchema(s).match(/"brand":/g)||[]).length,1);
  }
});
test('reviews: typed Shopify fields preserve 4.8 and 4 ratings; never count other app values',()=>{
  assert.deepEqual(parseProductReview(rating('4.8'),count(4)),{ratingValue:4.8,reviewCount:4,bestRating:5,worstRating:1});
  for (const [r,c] of [[rating(),count(0)], [rating(),count(-1)], [rating(),count(1.5)], [rating('6'),count(1)], [rating('0'),count(1)], [{value:'not json'},count(1)],[null,count(1)],[rating(),null],[rating('5','5','5'),count(1)],[rating(null),count(1)]]) {
    assert.equal(parseProductReview(r,c),null);
  }
});
test('variant photo preferred; product photo fallback used; no placeholder or invalid URLs',()=>{
  assert.deepEqual(buildProductSchema(product, variant, 'de').image,[product.featuredImage.url]);
  assert.deepEqual(buildProductSchema(product,{...variant,image:{url:'//cdn.shopify.com/variant.png'}},'en').image,['https://cdn.shopify.com/variant.png']);
  assert.deepEqual(buildProductSchema(product,{...variant,image:{url:'javascript:alert(1)'}},'de').image,[product.featuredImage.url]);
  const missing=buildProductSchema({...product,featuredImage:null},variant,'de');
  assert.equal('image' in missing,false);
  assert.equal('aggregateRating' in missing,false);
});
test('generic products use their own vendor, actual market price and stock; unknown vendor is omitted',()=>{
  const sansi={...product,title:'SANSI BR30',handle:'sansi-br30-36w-led-pflanzenlampe-e27-vollspektrum',vendor:'SANSI'};
  const s=buildProductSchema(sansi,{...variant,id:'gid://shopify/ProductVariant/56294743966081',price:{amount:'43.99',currencyCode:'EUR'},availableForSale:false},'en',sansi.title,parseProductReview(rating(),count(1)));
  assert.equal(s.brand.name,'SANSI');
  assert.equal(s.offers.price,'43.99');
  assert.equal(s.offers.availability,'https://schema.org/OutOfStock');
  assert.equal(s.aggregateRating.reviewCount,1);
  const missing=buildProductSchema({...sansi,vendor:' '},variant,'en');
  assert.equal('brand' in missing,false);
});
test('canonical renders as a real link descriptor and uses the same absolute URL as JSON-LD',()=>{
  for (const locale of ['de','en']) {
    assert.deepEqual(productCanonicalLink(product.handle,locale),[{tagName:'link',rel:'canonical',href:buildProductSchema(product,variant,locale).url}]);
    assert.deepEqual(productCanonicalLink(undefined,locale),[]);
  }
});
test('existing SEO titles do not repeat the store suffix',()=>{
  assert.equal(productSeoTitle('GELI Einsatz für Palido | LEAFerservice'),'GELI Einsatz für Palido | LEAFerservice');
  assert.equal(productSeoTitle('GELI Einsatz | LEAFerservice | LEAFerservice'),'GELI Einsatz | LEAFerservice');
  assert.equal(productSeoTitle('SANSI BR30'),'SANSI BR30 | LEAFerservice');
});
test('invalid offer data does not generate false price or stock',()=>{
  assert.equal('offers' in buildProductSchema(product,{...variant,price:{amount:'NaN',currencyCode:'EUR'}},'de'),false);
  assert.equal('offers' in buildProductSchema(product,undefined,'en'),false);
});
test('JSON script escapes embedded markup without changing parsed data',()=>{
  const s=buildProductSchema({...product,description:'</script><script>alert(1)</script>'},variant,'de');
  const raw=serializeProductSchema(s);
  assert.equal(raw.includes('<'),false);
  assert.deepEqual(JSON.parse(raw),s);
});
test('both product routes render shared schema exactly once and display the same real review',()=>{
  for (const path of ['products.$handle.tsx','en.products.$handle.tsx']) {
    const route = readFileSync(new URL('../app/routes/'+path,import.meta.url),'utf8');
    assert.equal((route.match(/type="application\/ld\+json"/g)||[]).length,1);
    assert.match(route,/buildProductSchema\(product, selectedVariant, '(de|en)', (product.title|displayTitle), review\)/);
    assert.match(route,/serializeProductSchema\(jsonLd\)/);
    assert.match(route,/loadProductReviewSummary\(context, handle\)/);
    assert.match(route,/review\.reviewCount/);
    assert.match(route,/productCanonicalLink\(product\?\.handle, '(de|en)'\)/);
    assert.match(route,/productSeoTitle\(/);
    assert.doesNotMatch(route,/href:\s*\`[^\`]*\$\{product\?\.handle/);
  }
  const route=readFileSync(new URL('../app/routes/en.products.$handle.tsx',import.meta.url),'utf8');
  assert.match(route,/isSunliteXL \? 'Venso · grow lighting' : \[product\.vendor, product\.productType\]/);
  assert.match(route,/Link to="\/en\/collections">Products/);
});
test('loader uses only public product rating metafields; errors fail closed and remain non-blocking',()=>{
  const loader=readFileSync(new URL('../app/lib/product-review.server.ts',import.meta.url),'utf8');
  assert.match(loader,/metafield\(namespace: "reviews", key: "rating"\)/);
  assert.match(loader,/metafield\(namespace: "reviews", key: "rating_count"\)/);
  assert.match(loader,/catch\s*\{[^}]*return null;/s);
  assert.doesNotMatch(loader,/namespace: "loox"/);
});
