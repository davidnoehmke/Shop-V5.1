'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {inspect,inspectNotFound,routes}=require('./storefront-release.cjs');
function response(path,html,status=200){return {status,url:`https://leaferservice.com${path}`,html};}
test('release probes check both real product-world structures, independently of marketing headlines',()=>{
  const path='/en/collections/pflanzsubstrate-mischungen';
  const html='<html lang="en"><main><h1>A new headline</h1><article class="mix-highlight"></article></main></html>';
  assert.deepEqual(inspect(path,response(path,html)),[]);
  assert.deepEqual(inspect(path,response(path,html.replace('mix-highlight','old-grid'))),['Ready-made mix highlights not delivered']);
  const led='/collections/pflanzenbeleuchtung';
  assert.deepEqual(inspect(led,response(led,'<html lang="de"><main><h1>Licht</h1><article class="led-highlight"></article></main></html>')),[]);
  assert.ok(routes.includes('/collections/pflanzsubstrate-mischungen'));
  assert.ok(routes.includes('/collections/pflanzenbeleuchtung'));
});
test('translated route must retain its locale, render main content, and contain no Liquid errors',()=>{
 const path='/en/pages/test';
 const issues=inspect(path,{status:200,url:'https://leaferservice.com/pages/test',html:'<html lang="de"><main>Liquid error: broken</main>'});
 assert.ok(issues.includes('English link lost locale'));
 assert.ok(issues.includes('Rendering error'));
 assert.ok(issues.includes('Expected document language en, received de'));
 assert.ok(issues.includes('Main content or primary heading missing'));
});
test('guide landing pages render directly and link to the blog in the same locale', () => {
  const blogPath = '/blogs/leafers-nice2know-blog';
  for (const [prefix, lang] of [['', 'de'], ['/en', 'en']]) {
    const path = `${prefix}/pages/ratgeber`;
    const target = `${prefix}${blogPath}`;
    const html = `<html lang="${lang}"><main><h1>Guide</h1><section class="home-guides"><a href="${target}">Blog</a></section></main></html>`;
    assert.deepEqual(inspect(path, response(path, html)), []);
    assert.deepEqual(inspect(path, response(target, html)), ['Guide page or its localized blog link missing']);
    assert.deepEqual(inspect(path, response(path, html.replace(target, '/pages/elsewhere'))), ['Guide page or its localized blog link missing']);
  }
  assert.ok(routes.includes('/pages/ratgeber'));
});
test('missing pages retain their locale and offer search and a link to the homepage advisor', () => {
  for (const [prefix, lang] of [['', 'de'], ['/en', 'en']]) {
    const path = `${prefix}/this-page-must-not-exist-leaf-release`;
    const html = `<html lang="${lang}"><main><h1>404</h1><a href="${prefix}/#LeafAdvisor">Planner</a><form action="${prefix}/search" method="get"><input name="q" type="search"></form></main></html>`;
    assert.deepEqual(inspectNotFound(path, response(path, html, 404)), []);
    assert.ok(inspectNotFound(path, response(path, html, 200)).includes('Expected HTTP 404, received 200'));
    assert.ok(inspectNotFound(path, response(path, html, 500)).includes('HTTP 500'));
    assert.ok(inspectNotFound(path, response(path, html.replace('#LeafAdvisor', '#elsewhere'), 404)).includes('Localized 404 advisor recovery link missing'));
    assert.ok(inspectNotFound(path, response(path, html.replace(`${prefix}/search`, '/external-search'), 404)).includes('Localized 404 search form missing'));
    assert.ok(inspectNotFound(path, response(path, html.replace('method="get"', 'method="post"'), 404)).includes('Localized 404 search form missing'));
    assert.ok(inspectNotFound(path, response(path, html.replace('name="q"', 'name="other"'), 404)).includes('Localized 404 search form missing'));
    assert.ok(inspectNotFound(path, response(path, html.replace('<h1>404</h1>', ''), 404)).includes('Main content or primary heading missing'));
    assert.ok(inspectNotFound(path, response(path, html.replace('>404<', '>Liquid error: broken<'), 404)).includes('Rendering error'));
    assert.ok(inspectNotFound(path, response(path, html.replace('>404<', '>Translation missing: page_404.title<'), 404)).includes('Rendering error'));
    assert.ok(inspectNotFound(path, response(path, html.replace(`lang="${lang}"`, 'lang="fr"'), 404)).includes(`Expected document language ${lang}, received fr`));
    assert.ok(inspectNotFound(path, response(path, html.replace(`href="${prefix}/#LeafAdvisor"`, `href="https://example.com${prefix}/#LeafAdvisor"`), 404)).includes('Localized 404 advisor recovery link missing'));
    const outsideMain = html.replace('</main>', '').replace('<main>', '<main></main>');
    assert.ok(inspectNotFound(path, response(path, outsideMain, 404)).includes('Localized 404 advisor recovery link missing'));
    assert.ok(inspectNotFound(path, response(path, outsideMain, 404)).includes('Localized 404 search form missing'));
    if (prefix) {
      assert.ok(inspectNotFound(path, response(path, html.replace('/en/#LeafAdvisor', '/#LeafAdvisor'), 404)).includes('Localized 404 advisor recovery link missing'));
      assert.ok(inspectNotFound(path, response(path, html.replace('/en/search', '/search'), 404)).includes('Localized 404 search form missing'));
    }
  }
});
