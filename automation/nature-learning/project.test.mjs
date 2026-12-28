import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {projectFiles} from './project.mjs';
import {validatePack} from './validate.mjs';

const root = new URL('../../', import.meta.url);
const pack = JSON.parse(await readFile(new URL('assets/leaf-nature-learning-data.json', root), 'utf8'));
const manifest = JSON.parse(await readFile(new URL('automation/nature-learning/publication.json', root), 'utf8'));

test('the shipped publication contains complete, connected learning content', () => {
  assert.deepEqual(validatePack(pack), []);
  assert.ok(pack.plants.length >= 50);
  assert.equal(new Set(pack.plants.map(plant => plant.scientific_name)).size, pack.plants.length);
  assert.ok(pack.scenarios.some(item => item.id === 'amoc-and-gulf-stream'));
  assert.ok(pack.scenarios.some(item => item.id === 'world-without-people'));
});

test('every shipped projection is reproducible and has the recorded digest', async () => {
  const files = projectFiles(pack, manifest.source_content_sha256);
  for (const [filename, value] of files) {
    assert.equal(await readFile(new URL(filename, root), 'utf8'), value, filename);
    if (manifest.files[filename]) {
      assert.equal(createHash('sha256').update(value).digest('hex'), manifest.files[filename].sha256);
      assert.equal(Buffer.byteLength(value), manifest.files[filename].bytes);
    }
    if (filename.endsWith('.liquid')) assert.ok(Buffer.byteLength(value) <= 256 * 1024, filename);
  }
});

test('both server-rendered reading editions have all content and resolving stable links', () => {
  const files = projectFiles(pack, manifest.source_content_sha256);
  for (const language of ['de', 'en']) {
    const reading = [...files].filter(([filename]) => filename.includes(`-${language}`) && !filename.includes('-schema-')).map(([,value]) => value).join('\n');
    const ids = [...reading.matchAll(/\bid="(nature-[^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, language);
    assert.equal(ids.length, pack.plants.length + pack.lessons.length + pack.scenarios.length);
    for (const match of reading.matchAll(/href="#(nature-[^"]+)"/g)) assert.ok(ids.includes(match[1]), `${language}: ${match[1]}`);
    assert.match(reading, /class="nature-learning__fallback" open/);
    assert.ok(Buffer.byteLength(reading) < 160000, `${language} lean reading edition`);
    assert.equal([...reading.matchAll(/<details\b/g)].length, 1, language);
    for (const plant of pack.plants) assert.ok(reading.includes(plant.scientific_name));
    for (const source of pack.sources) assert.ok(reading.includes(source.url.replaceAll('&', '&amp;')));
    // Source citations may use "/products/" on another host (e.g. NOAA NCEI).
    // Only the shop-relative product links are subject to the locale prefix.
    for (const [, href] of reading.matchAll(/href="(\/[^"]+)"/g)) {
      if (href.includes('/products/')) assert.ok(href.startsWith(language === 'en' ? '/en/products/' : '/products/'), href);
    }
  }
});

test('structured learning data describes actual free material at the correct language URLs', () => {
  const files = projectFiles(pack, manifest.source_content_sha256);
  for (const language of ['de', 'en']) {
    const script = files.get(`snippets/leaf-nature-learning-schema-${language}.liquid`).match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
    const schema = JSON.parse(script);
    assert.equal(schema['@type'], 'LearningResource');
    assert.equal(schema.inLanguage, language);
    assert.equal(schema.isAccessibleForFree, true);
    assert.equal(schema.version, pack.release_id);
    assert.equal(schema.hasPart.length, pack.plants.length + pack.lessons.length + pack.scenarios.length);
    assert.equal(new Set(schema.hasPart.map(item => item['@id'])).size, schema.hasPart.length);
    assert.ok(schema.url.startsWith(`https://leaferservice.com${language === 'en' ? '/en' : ''}/pages/nature-explorer`));
    assert.equal(schema.hasPart.filter(item => item.about?.['@type'] === 'Taxon').length, pack.plants.length);
    assert.equal(schema.citation.length, new Set(pack.sources.map(source => source.url)).size);
  }
});

test('plain-text content cannot create HTML, Liquid or script execution in generated files', () => {
  const modified = structuredClone(pack);
  const payload = '</script><img src=x onerror=alert(1)> {{ shop.email }} {% render "evil" %} & text';
  modified.plants[0].summary.de = payload;
  const files = projectFiles(modified, manifest.source_content_sha256);
  const reading = files.get('snippets/leaf-nature-learning-overview-de.liquid');
  assert.ok(!reading.includes('<img src=x'));
  assert.ok(!reading.includes('{{ shop.email }}'));
  assert.ok(!reading.includes('{% render "evil" %}'));
  const source = files.get('snippets/leaf-nature-learning-schema-de.liquid');
  assert.equal([...source.matchAll(/<\/script>/g)].length, 1);
  assert.ok(!source.includes('{{ shop.email }}'));
  const schema = JSON.parse(source.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema.hasPart[0].description, payload);
});

test('unpublished, incomplete and unsafe data cannot become a theme projection', () => {
  const draft = structuredClone(pack); delete draft.published_at;
  assert.throws(() => projectFiles(draft, manifest.source_content_sha256));
  const broken = structuredClone(pack); delete broken.scenarios[0].variants[0].timeline_label;
  assert.throws(() => projectFiles(broken, manifest.source_content_sha256));
  const unsafe = structuredClone(pack); unsafe.sources[0].url = 'javascript:alert(1)';
  assert.throws(() => projectFiles(unsafe, manifest.source_content_sha256));
  assert.throws(() => projectFiles(pack, ''), /content_sha256/);
});


test('historical release retains the original scenarios and contains all eleven four-phase historical scenarios', () => {
  const historical = pack.scenarios.filter(item => item.id.startsWith('historical-'));
  assert.equal(historical.length, 11);
  assert.ok(pack.scenarios.some(item => item.id === 'historical-surtsey-1963'));
  for (const item of historical) {
    assert.equal(item.model_kind, 'qualitative-teaching-scenario');
    assert.deepEqual(item.variants.map(step => step.visual_state), ['context', 'event', 'impact', 'recovery']);
    for (const step of item.variants) {
      assert.ok(step.narration.de && step.narration.en && step.timeline_label.de && step.timeline_label.en);
      assert.ok(step.zone.zoom >= 1 && step.zone.zoom <= 3);
    }
  }
  for (const id of ['amoc-and-gulf-stream','world-without-people','ice-and-coasts','forest-and-water','soil-cover-and-life']) assert.ok(pack.scenarios.some(item => item.id === id));
});
