const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = (path) => fs.readFileSync(path, 'utf8');

const DE_SLOGAN = 'Licht, Substrat, Botanik — durchdacht bis zur Wurzel.';
const EN_SLOGAN = 'Light, Substrate, Botany — thoughtfully engineered to the root.';
const DE_DESCRIPTION = 'LEAFerservice: Deutscher Shop für Zimmerpflanzen, LED-Pflanzenbeleuchtung & mineralische Substrate – fundierte Botanik trifft moderne Technik.';
const EN_DESCRIPTION = 'LEAFerservice: German shop for houseplants, LED grow lights & mineral specialty substrates – evidence-based botany meets modern technology.';

test('brand identity snippet prefers Shopify Admin brand fields and falls back to official DE/EN copy', () => {
  const snippet = read('snippets/leaf-brand-identity.liquid');

  assert.match(snippet, /shop\.brand\.slogan/);
  assert.match(snippet, /shop\.brand\.short_description/);
  assert.match(snippet, /leaf_brand_slogan == blank/);
  assert.match(snippet, /leaf_brand_description == blank/);
  assert.equal(snippet.includes(DE_SLOGAN), true);
  assert.equal(snippet.includes(EN_SLOGAN), true);
  assert.equal(snippet.includes(DE_DESCRIPTION), true);
  assert.equal(snippet.includes(EN_DESCRIPTION), true);
  assert.equal(DE_DESCRIPTION.length <= 150, true);
  assert.equal(EN_DESCRIPTION.length <= 150, true);
  assert.equal(DE_DESCRIPTION.length, 142);
  assert.match(snippet, /output: 'visible'|leaf_brand_output/);
  assert.match(snippet, /"slogan": \{\{ leaf_brand_slogan \| json \}\}/);
  assert.match(snippet, /"description": \{\{ leaf_brand_description \| json \}\}/);
});

test('homepage Organization JSON-LD emits brand slogan and short description fallbacks', () => {
  const theme = read('layout/theme.liquid');
  const booster = read('snippets/booster-seo.liquid');

  const organization = read('snippets/leaf-organization-schema.liquid');
  assert.match(theme, /render 'leaf-organization-schema'/);
  assert.match(organization, /render 'leaf-brand-identity', output: 'slogan'/);
  assert.match(organization, /render 'leaf-brand-identity', output: 'description'/);
  assert.match(organization, /"slogan": \{\{ leaf_brand_slogan \| json \}\}/);
  assert.match(organization, /"description": \{\{ leaf_brand_description \| json \}\}/);
  assert.doesNotMatch(theme, /"description": \{\{ shop\.description \| json \}\}/);
  assert.doesNotMatch(organization, /"description": \{\{ shop\.description \| json \}\}/);

  assert.match(booster, /render 'leaf-brand-identity', output: 'slogan'/);
  assert.match(booster, /render 'leaf-brand-identity', output: 'description'/);
  assert.match(booster, /"slogan": \{\{ leaf_brand_slogan \| json \}\}/);
  assert.match(booster, /"description": \{\{ leaf_brand_description \| json \}\}/);
});

test('visible brand identity renders from the isolated footer-group section', () => {
  const section = read('sections/leaf-brand-identity.liquid');
  const footerGroup = JSON.parse(read('sections/footer-group.json').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));

  assert.match(section, /render 'leaf-brand-identity', output: 'visible'/);
  assert.equal(footerGroup.sections.leaf_brand_identity.type, 'leaf-brand-identity');
  assert.equal(footerGroup.order.includes('leaf_brand_identity'), true);
  assert.equal(footerGroup.order.indexOf('leaf_brand_identity') < footerGroup.order.indexOf('footer'), true);
});
