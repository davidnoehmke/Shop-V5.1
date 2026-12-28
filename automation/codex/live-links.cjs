'use strict';
const fs = require('node:fs');
const {previewReference, previewUrl} = require('./theme-preview.cjs');
const {createStorefrontRequester} = require('./storefront-requester.cjs');
const origin = 'https://leaferservice.com';
const decode = value => value.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
function route(href, base = origin) {
  let url; try { url = new URL(decode(href), base); } catch { return null; }
  if (url.origin !== origin || /\.(?:pdf|jpg|jpeg|png|webp|svg|atom|json|js|css)$/i.test(url.pathname)) return null;
  if (/^\/(?:en\/)?(?:account|customer_authentication|checkout|cart\/|apps|admin|cdn)(?:\/|$)/.test(url.pathname)) return null;
  if (!/^\/(?:en\/)?(?:products|collections|pages|blogs|policies)(?:\/|$)/.test(url.pathname) && !['/', '/en', '/en/', '/cart', '/en/cart', '/search', '/en/search'].includes(url.pathname)) return null;
  return url.pathname;
}
function links(html, base) {
  return [...new Set([...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)].map(m => route(m[1], base)).filter(Boolean))];
}
function findings(path, status, finalUrl, html, expectedThemeId = null) {
  const issues = []; const final = new URL(finalUrl).pathname;
  if (status !== 200) issues.push(`HTTP ${status}`);
  if (!['/', '/en', '/en/'].includes(path) && ['/', '/en', '/en/'].includes(final)) issues.push('Resource redirected to homepage');
  if (path.startsWith('/en/') && !final.startsWith('/en/') && final !== '/en') issues.push('English link lost locale');
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  if (/Liquid (?:error|syntax error)|Translation missing:/i.test(visible)) issues.push('Rendering error');
  if (expectedThemeId) {
    let theme;
    try { theme = JSON.parse(html.match(/Shopify\.theme\s*=\s*(\{[^;]*\});/)?.[1] || '{}'); } catch { theme = {}; }
    if (String(theme.id) !== String(expectedThemeId)) issues.push('Expected preview theme was not rendered');
  }
  return issues;
}
function createRequester({fetchImpl = fetch, pause = ms => new Promise(resolve => setTimeout(resolve, ms)), interval = 1000} = {}) {
  let queue = Promise.resolve();
  const request = (url) => {
    const next = queue.then(async () => {
      await pause(interval);
      return fetchImpl(url, {redirect:'manual', signal:AbortSignal.timeout(25000), headers:{'user-agent':'LEAFerservice-link-audit/1.0 (+https://leaferservice.com)','accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'}});
    });
    queue = next.then(() => undefined, () => undefined);
    return next;
  };
  return async function get(url) {
  let error;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      let target = new URL(url), r;
      for (let redirects = 0; ; redirects++) {
        r = await request(target);
        if (![301,302,303,307,308].includes(r.status)) break;
        const location = r.headers.get('location');
        await r.text();
        if (!location || redirects >= 10) throw new Error('Invalid or excessive redirects');
        target = new URL(location, target);
        if (target.origin !== origin) throw new Error('External redirect');
      }
      const html = await r.text();
      if ((r.status === 429 || r.status >= 500) && attempt < 4) {
        const header = r.headers.get('retry-after');
        const seconds = header && /^\d+$/.test(header) ? Number(header) : header ? (Date.parse(header) - Date.now()) / 1000 : 5 * (attempt + 1);
        if (seconds > 60) return {status:r.status, url:target.href, html};
        await pause(Math.max(5000, Number.isFinite(seconds) ? seconds * 1000 : 5000));
        continue;
      }
      return {status:r.status, url:target.href, html};
    }
    catch (e) { error = e; }
  }
  throw error;
  };
}
const get = createStorefrontRequester();
const focusedPaths = [
  '/', '/en/', '/collections/pflanzenbeleuchtung', '/en/collections/pflanzenbeleuchtung',
  ...['', '/en'].flatMap(locale => [
    '/pages/venso-pflanzenlampen-kaufberatung',
    '/pages/pflanzenlicht-konfigurator',
    '/collections/venso',
    '/products/sunlite-7w-led-pflanzenlampe-mit-teleskopstab',
    '/products/venso-sunlite-xl-25w-led-pflanzenlampe',
    '/products/venso-grow-light-flexia-12w-pflanzenlampe-mit-klemme',
    '/products/venso-e27-pflanzenlampe-indoor-plants-7w-15w',
    '/products/venso-grow-light-winter-e27-pflanzenlampe-7w-15w',
    '/products/venso-grow-light-cultura-e27-pflanzenlampe-7w-15w',
    '/products/venso-plant-sun-7w-led-pflanzenlampe',
    '/products/venso-plant-sun-xl-20w-led-pflanzenlampe',
    '/products/venso-led-wall-spot-pflanzenleuchte-60-150-cm',
  ].map(path => locale + path)),
];

function isIncomplete(result) {
  return result.status === 0 || result.status === 429 || result.status >= 500;
}

async function main() {
  const preview = process.env.GITHUB_EVENT_PATH ? previewReference(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))) : null;
  console.log(preview ? `Checking verified theme preview ${preview.themeId} for ${preview.sha}` : 'Checking public production storefront');
  const todo = new Set(['/', '/en/', '/cart', '/en/cart', '/search', '/en/search']);
  // Keep the full crawl for an explicitly verified theme candidate; otherwise a PR
  // checks a bounded, bilingual set of storefront and VENSO entry points.
  const focused = process.argv.includes('--focused') && !preview;
  if (focused) {
    todo.clear();
    focusedPaths.forEach(path => todo.add(path));
  } else {
    const sitemap = await get(`${origin}/sitemap.xml`);
    if (sitemap.status !== 200) throw new Error('Sitemap unavailable');
    const maps = [...sitemap.html.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => decode(m[1]));
    for (const map of maps) {
      if (new URL(map).origin !== origin) throw new Error('External sitemap');
      const r = await get(map); if (r.status !== 200) throw new Error(`Sitemap HTTP ${r.status}`);
      for (const m of r.html.matchAll(/<loc>(.*?)<\/loc>/g)) { const path = route(m[1]); if (path) { todo.add(path); if (!path.startsWith('/en')) todo.add(path === '/' ? '/en/' : `/en${path}`); } }
    }
  }
  const seen = new Set(), results = [], sources = new Map();
  let complete = true;
  while (true) {
    const batch = [...todo].filter(p => !seen.has(p)).slice(0, 1); if (!batch.length) break;
    if (seen.size + batch.length > 1800) throw new Error('Crawl bound reached; verification incomplete');
    batch.forEach(p => seen.add(p));
    await Promise.all(batch.map(async path => {
      try {
        // Production uses www. Start on its canonical origin so no cookie crosses hosts.
        const base = focused ? 'https://www.leaferservice.com' : origin;
        const r = await get(previewUrl(new URL(path, base), preview));
        results.push({path, status:r.status, final:new URL(r.url).pathname, issues:findings(path,r.status,r.url,r.html,preview?.themeId)});
        if (r.status === 429 || r.status >= 500) complete = false;
        if (!focused && r.status === 200) for (const target of links(r.html,r.url)) { todo.add(target); if (!sources.has(target)) sources.set(target,new Set()); sources.get(target).add(path); }
      } catch (e) { results.push({path,status:0,issues:[e.message]}); complete = false; }
    }));
    if (seen.size % 50 === 0) console.log(`Verified ${seen.size} public routes`);
    if (!complete) break;
  }
  const failures = results.filter(r => r.issues.length).map(r => ({...r,sources:[...(sources.get(r.path)||[])].slice(0,8)}));
  const unavailable = failures.filter(isIncomplete);
  const broken = failures.filter(r => !isIncomplete(r));
  const report = {mode: preview ? 'preview' : 'production', scope: focused ? 'focused' : 'full', preview, complete: complete && unavailable.length === 0, checked:results.length, failures, unavailable, broken, results};
  fs.writeFileSync(process.env.LINK_REPORT || '/tmp/leaf-live-links.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({scope:report.scope,complete:report.complete,checked:results.length,broken,unavailable},null,2));
  if (!complete || failures.length) process.exitCode = 1;
}
module.exports = {route,links,findings,createRequester,focusedPaths,isIncomplete};
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode=1; });
