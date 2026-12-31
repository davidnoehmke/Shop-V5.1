'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

test('required Shopify theme directories stay at the repository root', () => {
  for (const directory of ['assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates']) {
    assert.equal(fs.statSync(path.join(root, directory)).isDirectory(), true, directory);
  }
  assert.equal(exists('layout/theme.liquid'), true);
  assert.equal(exists('config/settings_data.json'), true);
  assert.equal(exists('config/settings_schema.json'), true);
});

test('adjacent application and control-plane trees stay in place', () => {
  for (const relativePath of [
    'headless/package.json',
    'headless/AGENTS.md',
    'supabase/migrations',
    'supabase/functions',
    'automation/content-agent/agent-contract.json',
    'automation/nature-learning/project.mjs',
    'automation/nature-learning/publication.json',
    'apps/grow-calendar/package.json',
    'tests/seo_liquid_regression.py',
    'docs/SOURCE_OF_TRUTH.md',
    'docs/CHATGPT-CONTROL-PLANE.md',
    'docs/CHATGPT_CODEX_PIPELINE.md',
    '.github/workflows/ci.yml',
  ]) {
    assert.equal(exists(relativePath), true, relativePath);
  }
});

test('repository orientation files document the live layout', () => {
  for (const relativePath of ['AGENTS.md', 'docs/README.md', 'docs/REPOSITORY_MAP.md', 'tests/README.md', 'supabase/README.md']) {
    assert.equal(exists(relativePath), true, relativePath);
  }
  const agents = read('AGENTS.md');
  assert.match(agents, /docs\/SOURCE_OF_TRUTH\.md/);
  assert.match(agents, /automation\/content-agent\/agent-contract\.json/);
  assert.match(agents, /config\/settings_data\.json/);
  assert.match(agents, /leaf-nature-learning-data\.json/);
  const map = read('docs/REPOSITORY_MAP.md');
  assert.match(map, /live Shopify theme/);
  assert.match(map, /headless\//);
  assert.match(map, /supabase\//);
});

test('Shopify ignore rules keep non-theme trees out of CLI uploads', () => {
  const ignore = read('.shopifyignore');
  for (const entry of ['docs/', 'automation/', 'headless/', 'apps/', 'tests/', 'supabase/', 'AGENTS.md', 'DESIGN.md']) {
    assert.match(ignore, new RegExp(`^${entry.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm'), entry);
  }
});

test('generated Nature Explorer projections listed in the publication manifest exist', () => {
  const manifest = JSON.parse(read('automation/nature-learning/publication.json'));
  const files = Object.keys(manifest.files || {});
  assert.ok(files.includes('assets/leaf-nature-learning-data.json'));
  for (const relativePath of files) {
    assert.equal(exists(relativePath), true, relativePath);
    assert.match(relativePath, /^(assets\/leaf-nature-learning-data\.json|snippets\/leaf-nature-learning-)/);
  }
  assert.equal(exists('snippets/leaf-nature-cultivars.liquid'), true);
  assert.match(read('snippets/leaf-nature-cultivars.liquid'), /Generated from the Supabase Nature Explorer care-profile projection/);
  assert.equal(exists('snippets/leaf-nature-learning.liquid'), true);
});
