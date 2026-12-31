import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {assertValidPack, validatePack} from './validate.mjs';

const local = (de = 'Ein synthetischer Lerntext.', en = 'A synthetic learning text.') => ({de, en});
const catalog = [
  ['discover', 'Entdecken', 'Discover'], ['understand', 'Verstehen', 'Understand'],
  ['deepen', 'Vertiefen', 'Go deeper'], ['research', 'Forschen', 'Investigate'],
];
const levels = () => catalog.map(([id, de, en]) => ({
  id, title: local(de, en),
  text: local('Dieser synthetische Lerntext beschreibt eine prüfbare Beobachtung.', 'This synthetic lesson describes an observation that can be investigated.'),
  source_ids: ['example-source'],
}));
const quiz = () => ({
  question: local('Welche Antwort beschreibt den Vergleich?', 'Which answer describes the comparison?'),
  options: [local('Eine Beobachtung', 'An observation'), local('Eine Vermutung', 'An assumption'), local('Eine offene Frage', 'An open question')],
  correct_index: 0,
  explanation: local('Die erste Antwort entspricht der beschriebenen Beobachtung.', 'The first answer matches the observation described.'),
});

/** Synthetic examples exercise publication boundaries; they are not botanical content. */
function fixture(plantCount = 50) {
  const plants = Array.from({length: plantCount}, (_, index) => ({
    id: `test-plant-${index + 1}`,
    scientific_name: `Testus species${String.fromCharCode(97 + Math.floor(index / 26))}${String.fromCharCode(97 + index % 26)}`,
    common_name: local('Testpflanze', 'Test plant'), family: 'Testaceae', biome: 'temperate-forest',
    native_range: local('Synthetische Region', 'Synthetic region'), summary: local(),
    adaptations: [local('Beispielmerkmal', 'Example trait')], levels: levels(), observation: local(),
    misconception: local(), quiz: quiz(), source_ids: ['example-source'],
  }));
  const lessons = ['soil-basics', 'plant-observation'].map((id, index) => ({
    id, title: local(), summary: local(), estimated_minutes: 5,
    levels: levels(), plant_ids: ['test-plant-1'], prerequisite_ids: index ? ['soil-basics'] : [],
    quiz: quiz(), source_ids: ['example-source'],
  }));
  const diagrams = [
    ['ocean-example', 'ocean-circulation', ['active', 'weakened', 'disrupted']],
    ['succession-example', 'ecological-succession', ['maintained', 'pioneer', 'woodland', 'mosaic']],
    ['ice-example', 'ice-coast', ['ice-present', 'land-ice-loss', 'coastal-exposure']],
    ['forest-example', 'forest-water', ['intact', 'fragmented', 'degraded']],
    ['soil-example', 'soil-web', ['connected', 'disturbed', 'depleted']],
  ];
  const scenarios = diagrams.map(([id, visual, states]) => ({
    id, title: local(), summary: local(), model_kind: 'qualitative-teaching-scenario', visual,
    assumptions: [local('Eine ausdrücklich gesetzte Annahme.', 'An explicitly chosen assumption.')],
    limits: [local('Dieses Beispiel ist keine numerische Vorhersage.', 'This example is not a numerical prediction.')],
    variants: states.map(state => ({
      id: state, label: local(), description: local(), evidence_kind: 'hypothesis', visual_state: state,
      narration: local('Betrachte den erklärenden Zustand und prüfe seine ausdrücklich genannten Grenzen.', 'Examine the explanatory state and consider its explicitly stated limitations.'),
      zone: {label: local('Illustrative Region', 'Illustrative region'), lat: 0, lon: 0, zoom: 1.5},
      timeline_label: local('Qualitativer Vergleich', 'Qualitative comparison'),
      changes: [{label: local(), text: local(), evidence: local(), source_ids: ['example-source']}],
      plant_ids: ['test-plant-1'], question: local(),
    })),
    source_ids: ['example-source'],
  }));
  return {
    schema_version: 1, release_id: 'synthetic-release-v1', published_at: '2026-12-02T12:00:00Z',
    levels: catalog.map(([id, de, en]) => ({id, title: local(de, en)})),
    biomes: ['tropical-forest', 'seasonal-tropics', 'subtropical', 'drylands', 'temperate-forest', 'boreal-forest', 'wetlands', 'mediterranean', 'coastal-marine', 'grassland'].map(id => ({id, title: local()})),
    sources: [{id: 'example-source', label: 'Synthetic research record', publisher: 'Synthetic Research Institute', url: 'https://example.org/research', kind: 'research', accessed: '2026-12-02', note: local()}],
    plants, lessons, scenarios,
    pathways: [{id: 'example-pathway', title: local(), summary: local(), lesson_ids: ['soil-basics', 'plant-observation'], plant_ids: ['test-plant-1'], scenario_ids: ['ocean-example']}],
    glossary: [{id: 'example-term', term: local('Begriff', 'Term'), definition: local(), source_ids: ['example-source']}],
  };
}

function hasError(pack, expression, options) {
  const errors = validatePack(pack, options);
  assert.ok(errors.some(message => expression.test(message)), `Expected ${expression}; got:\n${errors.join('\n')}`);
}

function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

test('accepts a complete 50-species publication, all animation families, and title-only metadata catalogs without mutation', () => {
  const pack = freeze(fixture());
  assert.deepEqual(validatePack(pack), []);
  assert.equal(assertValidPack(pack), pack);
});

test('requires 50 distinct identified species by default, with an explicit configurable minimum', () => {
  hasError(fixture(49), /plants:.*50.*found 49/);
  assert.deepEqual(validatePack(fixture(1), {minPlants: 1}), []);
  const pack = fixture();
  pack.plants[49].scientific_name = 'Pinus spp.';
  hasError(pack, /plants\[49\]\.scientific_name:.*binomial/);
  hasError(pack, /plants:.*found 49/);
});

test('does not count aliases differing only in spacing or case as new species', () => {
  const pack = fixture();
  pack.plants[1].scientific_name = ' testus  speciesaa ';
  hasError(pack, /plants\[1\]\.scientific_name: duplicate plant species/);
  hasError(pack, /plants\[1\]\.scientific_name:.*binomial/);
});

test('rejects duplicate source IDs and cross-kind item IDs that would collide in storage', () => {
  const pack = fixture();
  pack.sources.push(structuredClone(pack.sources[0]));
  pack.glossary[0].id = pack.lessons[0].id;
  hasError(pack, /sources\[1\]\.id: duplicate id/);
  hasError(pack, /glossary\[0\]\.id: duplicate publication item id/);
});

test('checks release identity, schema version and real calendar dates rather than permissive date parsing', () => {
  const pack = fixture();
  pack.schema_version = '1';
  pack.release_id = '../draft';
  pack.published_at = '2026-02-29T12:00:00Z';
  pack.sources[0].accessed = '2026-04-31';
  hasError(pack, /schema_version/);
  hasError(pack, /release_id/);
  hasError(pack, /published_at/);
  hasError(pack, /sources\[0\]\.accessed/);
  const valid = fixture();
  valid.published_at = '2024-02-29T23:59:59.123456+01:00';
  valid.sources[0].accessed = '2024-02-29';
  assert.deepEqual(validatePack(valid), []);
});

test('draft mode only relaxes publication state and timestamp, not content completeness', () => {
  const pack = fixture();
  pack.status = 'draft';
  pack.published_at = null;
  hasError(pack, /status:.*published/);
  hasError(pack, /published_at/);
  assert.deepEqual(validatePack(pack, {requirePublished: false}), []);
  pack.plants[0].levels[0].text.en = '';
  hasError(pack, /plants\[0\]\.levels\[0\]\.text.en/, {requirePublished: false});
  const datedOnly = fixture();
  datedOnly.published_at = '2026-12-02';
  hasError(datedOnly, /published_at/);
});

test('rejects partial translations in plant content, source notes, quizzes, metadata and narration', () => {
  const pack = fixture();
  delete pack.plants[0].native_range.en;
  pack.sources[0].note.en = '   ';
  pack.plants[1].quiz.options[2].en = null;
  delete pack.biomes[0].title.de;
  delete pack.scenarios[0].variants[0].narration.en;
  for (const expression of [
    /plants\[0\]\.native_range.en/, /sources\[0\]\.note.en/,
    /plants\[1\]\.quiz.options\[2\]\.en/, /biomes\[0\]\.title.de/,
    /scenarios\[0\]\.variants\[0\]\.narration.en/,
  ]) hasError(pack, expression);
});

test('requires four substantive sourced learning levels in their declared order', () => {
  const pack = fixture();
  pack.plants[0].levels.pop();
  [pack.lessons[0].levels[0], pack.lessons[0].levels[1]] = [pack.lessons[0].levels[1], pack.lessons[0].levels[0]];
  pack.plants[1].levels[2].text.de = 'Kurz';
  pack.plants[2].levels[0].source_ids = [];
  hasError(pack, /plants\[0\]\.levels:.*four/);
  hasError(pack, /lessons\[0\]\.levels\[0\]\.id:.*discover/);
  hasError(pack, /plants\[1\]\.levels\[2\]\.text.de:.*20/);
  hasError(pack, /plants\[2\]\.levels\[0\]\.source_ids:.*at least 1/);
});

test('resolves sources inside scenario changes and future nested extension fields', () => {
  const pack = fixture();
  pack.scenarios[0].variants[0].changes[0].source_ids = ['missing-source'];
  pack.lessons[0].extension = {rationale: {source_ids: ['also-missing']}};
  hasError(pack, /scenarios\[0\]\.variants\[0\]\.changes\[0\]\.source_ids\[0\]: unknown source/);
  hasError(pack, /lessons\[0\]\.extension.rationale.source_ids\[0\]: unknown source/);
});

test('validates plant, lesson, scenario and biome references independently', () => {
  const pack = fixture();
  pack.plants[0].biome = 'unknown-biome';
  pack.lessons[0].plant_ids = ['missing-plant'];
  pack.lessons[1].prerequisite_ids = ['missing-lesson'];
  pack.pathways[0].scenario_ids = ['missing-scenario'];
  hasError(pack, /plants\[0\]\.biome/);
  hasError(pack, /lessons\[0\]\.plant_ids\[0\]: unknown plant/);
  hasError(pack, /lessons\[1\]\.prerequisite_ids\[0\]: unknown lesson/);
  hasError(pack, /pathways\[0\]\.scenario_ids\[0\]: unknown scenario/);
});

test('reports actual prerequisite cycles, including self-dependencies', () => {
  const pack = fixture();
  pack.lessons[0].prerequisite_ids = ['plant-observation'];
  hasError(pack, /prerequisite cycle: soil-basics -> plant-observation -> soil-basics/);
  pack.lessons[0].prerequisite_ids = ['soil-basics'];
  hasError(pack, /prerequisite cycle: soil-basics -> soil-basics/);
});

test('rejects unsafe source URLs without echoing credentials, while preserving public queries and anchors', () => {
  for (const url of [
    'http://example.org/research', 'javascript:alert(1)', '//example.org/research',
    'https://reader:very-secret@example.org/research', 'https://example.org/research?api_key=very-secret',
    'https://example.org/with space', 'https://example.org\\@another.example/research',
  ]) {
    const pack = fixture();
    pack.sources[0].url = url;
    const errors = validatePack(pack);
    assert.ok(errors.some(message => message.startsWith('sources[0].url:')), url);
    assert.ok(errors.every(message => !message.includes('very-secret')));
  }
  const publicQuery = fixture();
  publicQuery.sources[0].url = 'https://example.org/research?q=soil&version=1.0#methods';
  assert.deepEqual(validatePack(publicQuery), []);
});

test('ingredient links must remain public relative product handles, with both labels', () => {
  const pack = fixture();
  pack.plants[0].related_ingredients = [{label: local(), path: '/products/example-substrate'}];
  assert.deepEqual(validatePack(pack), []);
  for (const path of ['//evil.example/products/a', '/products/../admin', '/products/a?token=secret', '/products/%2e%2e', 'https://example.org/products/a']) {
    pack.plants[0].related_ingredients[0].path = path;
    hasError(pack, /related_ingredients\[0\]\.path:/);
  }
  pack.plants[0].related_ingredients[0].path = '/products/example-substrate';
  delete pack.plants[0].related_ingredients[0].label.en;
  hasError(pack, /related_ingredients\[0\]\.label.en:/);
});

test('scenario state, evidence, assumptions, limits and narration cannot silently degrade', () => {
  const pack = fixture();
  pack.scenarios[0].variants[0].visual_state = 'mosaic';
  pack.scenarios[0].variants[1].evidence_kind = 'predicted-fact';
  delete pack.scenarios[1].variants[0].narration;
  pack.scenarios[2].assumptions = [];
  pack.scenarios[3].limits = [];
  pack.scenarios[4].model_kind = 'climate-simulator';
  hasError(pack, /visual_state:.*ocean-circulation/);
  hasError(pack, /evidence_kind/);
  hasError(pack, /scenarios\[1\]\.variants\[0\]\.narration/);
  hasError(pack, /scenarios\[2\]\.assumptions/);
  hasError(pack, /scenarios\[3\]\.limits/);
  hasError(pack, /model_kind/);
});

test('every scenario step requires a complete bilingual timeline label before projection', () => {
  const pack = fixture();
  delete pack.scenarios[0].variants[0].timeline_label;
  pack.scenarios[1].variants[1].timeline_label.en = '   ';
  delete pack.scenarios[2].variants[2].timeline_label.de;
  hasError(pack, /scenarios\[0\]\.variants\[0\]\.timeline_label: expected an object/);
  hasError(pack, /scenarios\[1\]\.variants\[1\]\.timeline_label.en:/);
  hasError(pack, /scenarios\[2\]\.variants\[2\]\.timeline_label.de:/);
});

test('zoom zones reject non-numeric and out-of-bounds coordinates but accept boundary values and fractional zoom', () => {
  const pack = fixture();
  Object.assign(pack.scenarios[0].variants[0].zone, {lat: -90, lon: 180, zoom: 3});
  assert.deepEqual(validatePack(pack), []);
  Object.assign(pack.scenarios[0].variants[0].zone, {lat: NaN, lon: 181, zoom: '2'});
  hasError(pack, /zone.lat/);
  hasError(pack, /zone.lon/);
  hasError(pack, /zone.zoom/);
});

test('requires three quiz choices and a valid zero-based answer, with supported metadata catalogs and source kinds', () => {
  const pack = fixture();
  pack.plants[0].quiz.options.pop();
  pack.lessons[0].quiz.correct_index = 3;
  pack.sources[0].kind = 'advertisement';
  pack.biomes[0].id = 'invented-biome';
  pack.levels[0].id = 'beginner';
  hasError(pack, /quiz.options:.*three/);
  hasError(pack, /quiz.correct_index/);
  hasError(pack, /sources\[0\]\.kind/);
  hasError(pack, /biomes\[0\]\.id:.*unknown/);
  hasError(pack, /levels\[0\]\.id:.*discover/);
});

test('malformed input is reported instead of throwing, and circular extensions cannot enter a JSON snapshot', () => {
  for (const pack of [null, [], 42, 'pack', {}, {plants: 'wrong', sources: null}]) {
    assert.ok(validatePack(pack).length > 0);
  }
  const pack = fixture();
  pack.extension = {parent: pack};
  hasError(pack, /cyclic data cannot be a JSON publication/);
  assert.ok(validatePack(fixture(), {minPlants: -1}).some(message => message.startsWith('options.minPlants:')));
});

test('publication sections and local variant identities remain complete', () => {
  const pack = fixture();
  pack.scenarios = [pack.scenarios[0]];
  pack.scenarios[0].variants[1].id = pack.scenarios[0].variants[0].id;
  pack.glossary = [];
  pack.pathways[0].lesson_ids = [];
  hasError(pack, /scenarios:.*at least 2/);
  hasError(pack, /variants\[1\]\.id: duplicate/);
  hasError(pack, /glossary:.*at least 1/);
  hasError(pack, /pathways\[0\]\.lesson_ids:.*at least 1/);
});

test('assertValidPack exposes actionable errors and the CLI fails closed on invalid publication data', async () => {
  const invalid = fixture(49);
  assert.throws(() => assertValidPack(invalid), error => {
    assert.equal(error.name, 'NatureLearningValidationError');
    assert.ok(error.errors.some(message => /50.*found 49/.test(message)));
    assert.match(error.message, /Nature Explorer learning pack is invalid/);
    return true;
  });
  const directory = await mkdtemp(join(tmpdir(), 'nature-learning-validator-'));
  try {
    const filename = join(directory, 'pack.json');
    const cli = fileURLToPath(new URL('./validate.mjs', import.meta.url));
    await writeFile(filename, JSON.stringify(invalid));
    const failed = spawnSync(process.execPath, [cli, filename], {encoding: 'utf8'});
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /50.*found 49/);
    await writeFile(filename, JSON.stringify(fixture()));
    const passed = spawnSync(process.execPath, [cli, filename], {encoding: 'utf8'});
    assert.equal(passed.status, 0, passed.stderr);
    assert.match(passed.stdout, /50 plants/);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test('accepts distinct Earth system steps and rejects a misleading unsupported state', () => {
  const pack = fixture();
  const scene = pack.scenarios[0];
  const example = scene.variants[0];
  scene.visual = 'earth-system';
  scene.variants = ['magnetic-shield', 'ozone-and-uv', 'carbon-and-height', 'living-carbon']
    .map(id => ({...structuredClone(example), id, visual_state: id}));
  assert.deepEqual(validatePack(pack), []);
  scene.variants[1].visual_state = 'predicted-ozone-hole';
  hasError(pack, /scenarios\[0\]\.variants\[1\]\.visual_state/);
});
