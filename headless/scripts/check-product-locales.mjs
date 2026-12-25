import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// A built-server integration test, with deterministic mock Storefront responses.
// Never use real shop credentials or an external endpoint for this smoke test.
Object.assign(process.env, {
  SESSION_SECRET: 'product-locale-test-only',
  PUBLIC_STORE_DOMAIN: 'example.myshopify.com',
  PUBLIC_CHECKOUT_DOMAIN: 'example.myshopify.com',
  PUBLIC_STOREFRONT_API_TOKEN: 'product-locale-test',
  SUPABASE_URL: '',
  SUPABASE_PUBLISHABLE_KEY: '',
});
const {buildManifest} = JSON.parse(readFileSync('.vercel/react-router-build-result.json', 'utf8'));
const bundles = Object.values(buildManifest.serverBundles);
assert.ok(bundles.length, 'Vercel SSR build required');

const translations = {
  DE: {handle: 'kakteen', title: 'Kakteen-Substrat', description: 'Mineralisches Substrat für Kakteen und Sukkulenten.'},
  EN: {handle: 'cactus', title: 'Cactus substrate', description: 'Mineral substrate for cacti and succulents.'},
  FR: {handle: 'cactees', title: 'Substrat pour cactées', description: 'Substrat minéral pour les cactus et plantes grasses.'},
};
const productId = 'gid://shopify/Product/123';
const fallbackId = 'gid://shopify/Product/456';
const variantId = 'gid://shopify/ProductVariant/789';
const shop = {id: 'gid://shopify/Shop/1', name: 'LEAFerservice', description: '', primaryDomain: {url: 'https://leaferservice.com'}, brand: null};
const menu = {id:'gid://shopify/Menu/1', items:[]};

function localizedProduct(lang, isFallback) {
  const t = isFallback ? {...translations.DE,handle: 'nicht-uebersetzt'} : translations[lang];
  assert.ok(t, 'expected explicit storefront language ' + lang);
  const optionName = lang === 'FR' ? 'Volume' : lang === 'EN' ? 'Size' : 'Größe';
  const selectedOptions = [{name: optionName, value: '2 L'}];
  const variant = {
    id:variantId, title:'2 L', availableForSale:true, compareAtPrice:null,
    image:null, price:{amount:'5.99',currencyCode:'EUR'},
    product:{title:t.title,handle:t.handle}, selectedOptions, sku:'FIXTURE-2L',
    unitPrice:{amount:'3.0',currencyCode:'EUR'},
  };
  return {
    id:isFallback?fallbackId:productId, ...t, vendor:'LEAFerservice', productType:'Substrat',
    descriptionHtml:'<p>'+t.description+'</p>',
    seo:{title:t.title,description:t.description}, tags:[],
    featuredImage:null, collections:{nodes:[]},
    encodedVariantExistence:'v1_0', encodedVariantAvailability:'v1_0',
    options:[{name:optionName,optionValues:[{name:'2 L',firstSelectableVariant:variant,swatch:null}]}],
    selectedOrFirstAvailableVariant:variant, adjacentVariants:[],
  };
}
const originalFetch=globalThis.fetch;
const localeReads=[];
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  assert.equal(url.hostname, 'example.myshopify.com', 'fixture must not make an external request');
  const raw = typeof init?.body === 'string' ? init.body : await new Response(init?.body).text();
  const {query, variables = {}} = JSON.parse(raw);
  const operation = query.match(/\bquery\s+([A-Za-z0-9_]+)/)?.[1];
  let data;
  switch (operation) {
    case 'Header': data={shop,menu}; break;
    case 'Footer': data={menu}; break;
    case 'ShopData': data={shop:{id:shop.id},localization:{country:{currency:{isoCode:'EUR'}},language:{isoCode:variables.language || 'DE'}}}; break;
    case 'Product':
    case 'EnglishProduct': {
      localeReads.push({operation,language:variables.language,handle:variables.handle});
      const product = localizedProduct(variables.language || 'DE',variables.handle === 'nicht-uebersetzt');
      data={product};
      break;
    }
    case 'LeafProductLanguage':
      localeReads.push({operation,language:variables.language,id:variables.id});
      data={node:localizedProduct(variables.language,variables.id === fallbackId)};
      break;
    case 'RelatedPlantLightingArticles': data={articles:{nodes:[]}}; break;
    case 'SitemapProducts': data={sitemap:{resources:{items:[{handle:'kakteen',updatedAt:'2026-12-24T00:00:00Z'}]}}};break;
    default: throw new Error('Unexpected mocked Storefront GraphQL operation: '+operation);
  }
  return Response.json({data});
};

try {
  for (const bundle of bundles) {
    const {default: handler}=await import(pathToFileURL(resolve(bundle.file)).href);
    const read=async(path,host='leaferservice.com')=>{
      const response=await handler(new Request('https://'+host+path,{headers:{'user-agent':'Googlebot'}}));
      return {response,html:await response.text()};
    };
    const de=await read('/products/kakteen');
    assert.equal(de.response.status,200);
    assert.match(de.html,/<html lang="de">/);
    assert.match(de.html,/<link rel="canonical" href="https:\/\/leaferservice\.com\/products\/kakteen"/);
    assert.match(de.html,/<link rel="alternate" hrefLang="de" href="https:\/\/leaferservice\.com\/products\/kakteen"/i);
    assert.match(de.html,/<link rel="alternate" hrefLang="en" href="https:\/\/leaferservice\.com\/en\/products\/cactus"/i);
    assert.doesNotMatch(de.html,/<meta rel="canonical"/);

    const en=await read('/en/products/cactus');
    assert.equal(en.response.status,200);
    assert.match(en.html,/<html lang="en">/);
    assert.match(en.html,/<link rel="canonical" href="https:\/\/leaferservice\.com\/en\/products\/cactus"/);
    assert.match(en.html,/<link rel="alternate" hrefLang="de" href="https:\/\/leaferservice\.com\/products\/kakteen"/i);
    assert.match(en.html,/<link rel="alternate" hrefLang="en" href="https:\/\/leaferservice\.com\/en\/products\/cactus"/i);

    const fr=await read('/fr/products/cactees');
    assert.equal(fr.response.status,200);
    assert.match(fr.html,/<html lang="fr">/);
    assert.match(fr.html,/Substrat pour cactées/);
    assert.match(fr.html,/Version française en cours de vérification/);
    assert.match(fr.html,/Ajouter au panier/);
    assert.match(fr.html,/<link rel="canonical" href="https:\/\/leaferservice\.com\/fr\/products\/cactees"/);
    assert.match(fr.html,/<meta name="robots" content="noindex,follow"/);
    assert.doesNotMatch(fr.html,/<link rel="alternate"/);
    assert.doesNotMatch(fr.html,/<h1>Kakteen-Substrat<\/h1>/);

    const fallback=await read('/fr/products/nicht-uebersetzt');
    assert.equal(fallback.response.status,302);
    assert.equal(fallback.response.headers.get('Location'),'/products/nicht-uebersetzt');
    const fallbackEnglish=await read('/en/products/nicht-uebersetzt');
    assert.equal(fallbackEnglish.response.status,200);
    assert.match(fallbackEnglish.html,/<meta name="robots" content="noindex,follow"/);
    assert.match(fallbackEnglish.html,/<link rel="canonical" href="https:\/\/leaferservice\.com\/products\/nicht-uebersetzt"/);
    assert.doesNotMatch(fallbackEnglish.html,/<link rel="alternate"/);

    const preview=await read('/fr/products/cactees','preview.example');
    assert.equal(preview.response.status,200);
    assert.match(preview.response.headers.get('X-Robots-Tag'),/noindex, nofollow/);
    const sitemap=await read('/sitemap/products/1.xml');
    assert.equal(sitemap.response.status,200);
    assert.match(sitemap.html,/<loc>https:\/\/leaferservice\.com\/products\/kakteen<\/loc>/);
    assert.doesNotMatch(sitemap.html,/EN-US|EN-CA|FR-CA|xhtml:link rel="alternate"/);
    assert.ok(localeReads.some(r=>r.operation==='Product'&&r.language==='FR'));
    assert.ok(localeReads.some(r=>r.operation==='LeafProductLanguage'&&r.language==='DE'));
    assert.ok(localeReads.some(r=>r.operation==='LeafProductLanguage'&&r.language==='EN'));
  }
  console.log('Built SSR: DE/EN canonical and reciprocal alternates; genuine FR 200/noindex, missing FR 302, missing EN noindex, preview noindex and primary-only sitemap all passed (mocked Shopify responses).');
} finally { globalThis.fetch=originalFetch; }
