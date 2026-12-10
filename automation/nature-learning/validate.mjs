import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const LEVEL_IDS = ['discover', 'understand', 'deepen', 'research'];
const BIOME_IDS = new Set([
  'tropical-forest', 'seasonal-tropics', 'subtropical', 'drylands',
  'temperate-forest', 'boreal-forest', 'wetlands', 'mediterranean',
  'coastal-marine', 'grassland',
]);
const SOURCE_KINDS = new Set([
  'botanical-reference', 'research', 'institutional-guide', 'assessment', 'dataset',
]);
const EVIDENCE_KINDS = new Set(['observation', 'model-projection', 'hypothesis']);
const VISUAL_STATES = new Map([
  ['ocean-circulation', new Set(['active', 'weakened', 'disrupted'])],
  ['ecological-succession', new Set(['maintained', 'pioneer', 'woodland', 'mosaic'])],
  ['ice-coast', new Set(['ice-present', 'land-ice-loss', 'coastal-exposure'])],
  ['forest-water', new Set(['intact', 'fragmented', 'degraded'])],
  ['soil-web', new Set(['connected', 'disturbed', 'depleted'])],
  ['earth-system', new Set(['magnetic-shield', 'ozone-and-uv', 'carbon-and-height', 'living-carbon', 'ozone-controls', 'ozone-recovery-conditions', 'ocean-carbon-uptake', 'ocean-carbonate-response'])],
  ['historic-aerosol', new Set(["context","event","impact","recovery"])],
  ['historic-dust', new Set(["context","event","impact","recovery"])],
  ['historic-tectonic', new Set(["context","event","impact","recovery"])],
  ['historic-volcano', new Set(["context","event","impact","recovery"])],
  ['historic-fire', new Set(["context","event","impact","recovery"])],
  ['historic-tsunami', new Set(["context","event","impact","recovery"])],
  ['historic-storm', new Set(["context","event","impact","recovery"])],
  ['historic-reef', new Set(["context","event","impact","recovery"])],
  ['historic-flood', new Set(["context","event","impact","recovery"])],
]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BINOMIAL = /^[A-Z][a-z]+(?:-[a-z]+)* [a-z]+(?:-[a-z]+)*$/;
const AUTH_PARAMETER = /^(?:access[_-]?token|authorization|auth|api[_-]?key|key|token|password|secret|signature|sig|x-amz-credential|x-amz-signature|x-goog-credential|x-goog-signature)$/i;
const PRODUCT_PATH = /^\/products\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function validDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= days[m - 1];
}

function validTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  if (Number(match[2]) > 23 || Number(match[3]) > 59 || Number(match[4]) > 59) return false;
  if (match[5] !== 'Z' && (Number(match[5].slice(1, 3)) > 23 || Number(match[5].slice(4)) > 59)) return false;
  return Number.isFinite(Date.parse(value));
}

/**
 * Validate the public publication contract without mutating content or fetching URLs.
 * Provenance, botanical acceptance and the existence of product handles still need
 * editorial verification; syntactically valid URLs do not establish those facts.
 */
export function validatePack(pack, options = {}) {
  const errors = [];
  const error = (path, message) => errors.push(`${path}: ${message}`);
  if (!object(options)) return ['options: expected an object'];
  const {requirePublished = true, minPlants = 50} = options;
  if (typeof requirePublished !== 'boolean') error('options.requirePublished', 'expected a boolean');
  if (!Number.isSafeInteger(minPlants) || minPlants < 0) error('options.minPlants', 'expected a non-negative safe integer');
  if (!object(pack)) {
    error('pack', 'expected an object');
    return errors;
  }
  if (errors.length) return errors;

  const checkedLocalized = new Set();
  const checkedRefs = new Set();
  function record(value, path) {
    if (object(value)) return true;
    error(path, 'expected an object');
    return false;
  }
  function text(value, path, minLength = 1) {
    if (typeof value !== 'string' || value.trim().length < minLength) {
      error(path, `expected a non-empty string${minLength > 1 ? ` with at least ${minLength} characters` : ''}`);
      return false;
    }
    return true;
  }
  function slug(value, path) {
    if (typeof value !== 'string' || !SLUG.test(value)) {
      error(path, 'expected a lowercase ASCII slug (letters, digits and single hyphens)');
      return false;
    }
    return true;
  }
  function localized(value, path, minLength = 1) {
    checkedLocalized.add(path);
    if (!record(value, path)) return;
    text(value.de, `${path}.de`, minLength);
    text(value.en, `${path}.en`, minLength);
  }
  function array(value, path, minLength = 0) {
    if (!Array.isArray(value)) {
      error(path, 'expected an array');
      return [];
    }
    if (value.length < minLength) error(path, `expected at least ${minLength} item${minLength === 1 ? '' : 's'}`);
    return value;
  }
  function entries(values, path) {
    const result = new Map();
    for (const [i, item] of values.entries()) {
      const itemPath = `${path}[${i}]`;
      if (!record(item, itemPath) || !slug(item.id, `${itemPath}.id`)) continue;
      if (result.has(item.id)) error(`${itemPath}.id`, `duplicate id ${JSON.stringify(item.id)}; first defined at ${result.get(item.id).path}.id`);
      else result.set(item.id, {item, path: itemPath});
    }
    return result;
  }
  function refs(value, path, target, type, minLength = 0) {
    checkedRefs.add(path);
    const seen = new Set();
    for (const [i, id] of array(value, path, minLength).entries()) {
      if (!slug(id, `${path}[${i}]`)) continue;
      if (!target.has(id)) error(`${path}[${i}]`, `unknown ${type} id ${JSON.stringify(id)}`);
      if (seen.has(id)) error(`${path}[${i}]`, `duplicate ${type} reference ${JSON.stringify(id)}`);
      seen.add(id);
    }
  }
  function localizedList(value, path, minLength = 1) {
    for (const [i, item] of array(value, path, minLength).entries()) localized(item, `${path}[${i}]`);
  }
  function quiz(value, path) {
    if (!record(value, path)) return;
    localized(value.question, `${path}.question`);
    localized(value.explanation, `${path}.explanation`);
    const choices = array(value.options, `${path}.options`);
    if (choices.length !== 3) error(`${path}.options`, 'expected exactly three options');
    for (const [i, choice] of choices.entries()) localized(choice, `${path}.options[${i}]`);
    if (!Number.isInteger(value.correct_index) || value.correct_index < 0 || value.correct_index >= choices.length) {
      error(`${path}.correct_index`, 'expected a zero-based integer selecting an existing option');
    }
  }
  function related(value, path) {
    if (!own(value, 'related_ingredients')) return;
    for (const [i, ingredient] of array(value.related_ingredients, `${path}.related_ingredients`).entries()) {
      const at = `${path}.related_ingredients[${i}]`;
      if (!record(ingredient, at)) continue;
      localized(ingredient.label, `${at}.label`);
      if (typeof ingredient.path !== 'string' || !PRODUCT_PATH.test(ingredient.path)) {
        error(`${at}.path`, 'expected a relative /products/lowercase-handle URL without a query, fragment, credentials or traversal');
      }
    }
  }

  if (pack.schema_version !== 1) error('schema_version', 'expected supported schema version 1');
  if (slug(pack.release_id, 'release_id') && (pack.release_id.length < 3 || pack.release_id.length > 101)) {
    error('release_id', 'expected a release identifier between 3 and 101 characters');
  }
  if (own(pack, 'status')) {
    if (!['draft', 'published', 'retired'].includes(pack.status)) error('status', 'expected draft, published or retired');
    if (requirePublished && pack.status !== 'published') error('status', 'a public pack must be published');
  }
  const publicationRequired = requirePublished || pack.status === 'published' || pack.status === 'retired';
  if (publicationRequired || (own(pack, 'published_at') && pack.published_at !== null)) {
    if (!validTimestamp(pack.published_at)) error('published_at', 'expected a real ISO timestamp with time and timezone');
  }

  const catalogLevels = array(pack.levels, 'levels');
  const levelCatalog = entries(catalogLevels, 'levels');
  if (catalogLevels.length !== LEVEL_IDS.length) error('levels', 'expected exactly four catalog levels');
  for (const [i, level] of catalogLevels.entries()) {
    if (!object(level)) continue;
    if (level.id !== LEVEL_IDS[i]) error(`levels[${i}].id`, `expected ${LEVEL_IDS[i] ?? 'no additional level'} in learning order`);
    localized(level.title, `levels[${i}].title`);
  }
  const catalogBiomes = array(pack.biomes, 'biomes', 1);
  const biomeCatalog = entries(catalogBiomes, 'biomes');
  for (const [i, biome] of catalogBiomes.entries()) {
    if (!object(biome)) continue;
    if (!BIOME_IDS.has(biome.id)) error(`biomes[${i}].id`, 'unknown schema-1 biome');
    localized(biome.title, `biomes[${i}].title`);
  }

  const collections = {};
  const maps = {};
  for (const name of ['sources', 'plants', 'lessons', 'scenarios', 'pathways', 'glossary']) {
    const minimum = name === 'plants' ? 0 : name === 'scenarios' ? 2 : 1;
    collections[name] = array(pack[name], name, minimum);
    maps[name] = entries(collections[name], name);
  }
  // These item kinds share one (release_id, slug) key in the authoring database.
  const itemIds = new Map();
  for (const name of ['plants', 'lessons', 'scenarios', 'pathways', 'glossary']) {
    for (const [id, entry] of maps[name]) {
      if (itemIds.has(id)) error(`${entry.path}.id`, `duplicate publication item id ${JSON.stringify(id)}; first defined at ${itemIds.get(id)}.id`);
      else itemIds.set(id, entry.path);
    }
  }
  const sourceRefs = (value, path) => refs(value, path, maps.sources, 'source', 1);
  function learningLevels(value, path) {
    const values = array(value, path);
    entries(values, path);
    if (values.length !== 4) error(path, 'expected exactly four learning levels');
    for (const [i, level] of values.entries()) {
      const at = `${path}[${i}]`;
      if (!object(level)) continue;
      if (level.id !== LEVEL_IDS[i]) error(`${at}.id`, `expected ${LEVEL_IDS[i] ?? 'no additional level'} in learning order`);
      if (!levelCatalog.has(level.id)) error(`${at}.id`, 'level is missing from the catalog');
      localized(level.title, `${at}.title`);
      localized(level.text, `${at}.text`, 20);
      sourceRefs(level.source_ids, `${at}.source_ids`);
    }
  }

  for (const [i, source] of collections.sources.entries()) {
    const at = `sources[${i}]`;
    if (!object(source)) continue;
    text(source.label, `${at}.label`);
    text(source.publisher, `${at}.publisher`);
    localized(source.note, `${at}.note`);
    if (!SOURCE_KINDS.has(source.kind)) error(`${at}.kind`, 'expected a supported source kind');
    if (!validDate(source.accessed)) error(`${at}.accessed`, 'expected a real ISO calendar date (YYYY-MM-DD)');
    try {
      if (typeof source.url !== 'string' || !source.url.startsWith('https://') || /[\s\\]/u.test(source.url)) throw new Error('format');
      const url = new URL(source.url);
      if (url.protocol !== 'https:' || !url.hostname) throw new Error('format');
      if (url.username || url.password || [...url.searchParams.keys()].some(key => AUTH_PARAMETER.test(key))) {
        error(`${at}.url`, 'source URLs must not contain credentials or authentication parameters');
      }
    } catch {
      // Do not echo a rejected URL: it might contain credentials.
      error(`${at}.url`, 'expected an absolute HTTPS URL without whitespace or backslashes');
    }
  }

  const species = new Map();
  const validSpecies = new Set();
  for (const [i, plant] of collections.plants.entries()) {
    const at = `plants[${i}]`;
    if (!object(plant)) continue;
    const name = plant.scientific_name;
    if (typeof name !== 'string' || !BINOMIAL.test(name) || / (?:sp|spp|cf|aff)$/.test(name)) {
      error(`${at}.scientific_name`, 'expected an identified species binomial: Genus epithet, without author, cultivar, rank or sp./spp. placeholder');
    } else validSpecies.add(name.toLowerCase());
    if (typeof name === 'string') {
      const identity = name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
      if (species.has(identity)) error(`${at}.scientific_name`, `duplicate plant species; first defined at ${species.get(identity)}.scientific_name`);
      else species.set(identity, at);
    }
    text(plant.family, `${at}.family`);
    if (!biomeCatalog.has(plant.biome)) error(`${at}.biome`, 'expected a biome id defined in the catalog');
    for (const field of ['common_name', 'native_range', 'summary', 'observation', 'misconception']) localized(plant[field], `${at}.${field}`);
    localizedList(plant.adaptations, `${at}.adaptations`);
    learningLevels(plant.levels, `${at}.levels`);
    quiz(plant.quiz, `${at}.quiz`);
    sourceRefs(plant.source_ids, `${at}.source_ids`);
    related(plant, at);
  }
  if (validSpecies.size < minPlants) error('plants', `expected at least ${minPlants} distinct identified binomial species; found ${validSpecies.size}`);

  for (const [i, lesson] of collections.lessons.entries()) {
    const at = `lessons[${i}]`;
    if (!object(lesson)) continue;
    localized(lesson.title, `${at}.title`);
    localized(lesson.summary, `${at}.summary`);
    if (!Number.isFinite(lesson.estimated_minutes) || lesson.estimated_minutes <= 0) error(`${at}.estimated_minutes`, 'expected a positive finite number');
    learningLevels(lesson.levels, `${at}.levels`);
    refs(lesson.plant_ids, `${at}.plant_ids`, maps.plants, 'plant');
    refs(lesson.prerequisite_ids, `${at}.prerequisite_ids`, maps.lessons, 'lesson');
    quiz(lesson.quiz, `${at}.quiz`);
    sourceRefs(lesson.source_ids, `${at}.source_ids`);
    related(lesson, at);
  }

  for (const [i, scenario] of collections.scenarios.entries()) {
    const at = `scenarios[${i}]`;
    if (!object(scenario)) continue;
    localized(scenario.title, `${at}.title`);
    localized(scenario.summary, `${at}.summary`);
    if (scenario.model_kind !== 'qualitative-teaching-scenario') error(`${at}.model_kind`, 'expected qualitative-teaching-scenario');
    const states = VISUAL_STATES.get(scenario.visual);
    if (!states) error(`${at}.visual`, 'expected a supported schematic visual kind');
    localizedList(scenario.assumptions, `${at}.assumptions`);
    localizedList(scenario.limits, `${at}.limits`);
    sourceRefs(scenario.source_ids, `${at}.source_ids`);
    related(scenario, at);
    const variants = array(scenario.variants, `${at}.variants`, 1);
    entries(variants, `${at}.variants`);
    for (const [j, variant] of variants.entries()) {
      const v = `${at}.variants[${j}]`;
      if (!object(variant)) continue;
      for (const field of ['label', 'description', 'question', 'narration', 'timeline_label']) localized(variant[field], `${v}.${field}`);
      if (!EVIDENCE_KINDS.has(variant.evidence_kind)) error(`${v}.evidence_kind`, 'expected observation, model-projection or hypothesis');
      if (states && !states.has(variant.visual_state)) error(`${v}.visual_state`, `state does not belong to ${scenario.visual}`);
      refs(variant.plant_ids, `${v}.plant_ids`, maps.plants, 'plant');
      if (record(variant.zone, `${v}.zone`)) {
        localized(variant.zone.label, `${v}.zone.label`);
        for (const [field, minimum, maximum] of [['lat', -90, 90], ['lon', -180, 180], ['zoom', 1, 3]]) {
          const number = variant.zone[field];
          if (!Number.isFinite(number) || number < minimum || number > maximum) error(`${v}.zone.${field}`, `expected a finite number between ${minimum} and ${maximum}`);
        }
      }
      for (const [k, change] of array(variant.changes, `${v}.changes`, 1).entries()) {
        const c = `${v}.changes[${k}]`;
        if (!record(change, c)) continue;
        for (const field of ['label', 'text', 'evidence']) localized(change[field], `${c}.${field}`);
        sourceRefs(change.source_ids, `${c}.source_ids`);
      }
    }
  }
  for (const [i, pathway] of collections.pathways.entries()) {
    const at = `pathways[${i}]`;
    if (!object(pathway)) continue;
    localized(pathway.title, `${at}.title`);
    localized(pathway.summary, `${at}.summary`);
    refs(pathway.lesson_ids, `${at}.lesson_ids`, maps.lessons, 'lesson', 1);
    refs(pathway.plant_ids, `${at}.plant_ids`, maps.plants, 'plant');
    refs(pathway.scenario_ids, `${at}.scenario_ids`, maps.scenarios, 'scenario');
  }
  for (const [i, entry] of collections.glossary.entries()) {
    const at = `glossary[${i}]`;
    if (!object(entry)) continue;
    localized(entry.term, `${at}.term`);
    localized(entry.definition, `${at}.definition`);
    sourceRefs(entry.source_ids, `${at}.source_ids`);
  }

  // Iterative DFS reports actual prerequisite cycles, without recursion limits.
  const visitState = new Map();
  const dependencies = id => {
    const value = maps.lessons.get(id).item.prerequisite_ids;
    return Array.isArray(value) ? value.filter(ref => maps.lessons.has(ref)) : [];
  };
  for (const start of maps.lessons.keys()) {
    if (visitState.has(start)) continue;
    const frames = [{id: start, next: 0, refs: dependencies(start)}];
    const path = [start];
    visitState.set(start, 1);
    while (frames.length) {
      const frame = frames.at(-1);
      if (frame.next === frame.refs.length) {
        visitState.set(frame.id, 2);
        frames.pop();
        path.pop();
        continue;
      }
      const next = frame.refs[frame.next++];
      if (visitState.get(next) === 1) {
        error(`${maps.lessons.get(frame.id).path}.prerequisite_ids`, `prerequisite cycle: ${[...path.slice(path.indexOf(next)), next].join(' -> ')}`);
      } else if (!visitState.has(next)) {
        visitState.set(next, 1);
        path.push(next);
        frames.push({id: next, next: 0, refs: dependencies(next)});
      }
    }
  }

  // Also cover source references and localization in future extension fields.
  const active = new WeakSet();
  function inspect(value, path, depth = 0) {
    if (value === null || typeof value !== 'object') return;
    if (active.has(value)) return error(path, 'cyclic data cannot be a JSON publication');
    if (depth > 64) return error(path, 'publication data is nested too deeply');
    active.add(value);
    if (!Array.isArray(value) && (own(value, 'de') || own(value, 'en')) && !checkedLocalized.has(path)) localized(value, path);
    for (const [key, child] of Object.entries(value)) {
      const childPath = Array.isArray(value) ? `${path}[${key}]` : path ? `${path}.${key}` : key;
      if (key === 'source_ids' && !checkedRefs.has(childPath)) sourceRefs(child, childPath);
      inspect(child, childPath, depth + 1);
    }
    active.delete(value);
  }
  inspect(pack, '');
  return errors;
}

export function assertValidPack(pack, options) {
  const errors = validatePack(pack, options);
  if (errors.length) {
    const error = new Error(`Nature Explorer learning pack is invalid:\n${errors.map(message => `- ${message}`).join('\n')}`);
    error.name = 'NatureLearningValidationError';
    error.errors = errors;
    throw error;
  }
  return pack;
}

async function main(args) {
  const options = {};
  let filepath;
  for (const arg of args) {
    if (arg === '--draft') options.requirePublished = false;
    else if (/^--min-plants=\d+$/.test(arg)) options.minPlants = Number(arg.slice('--min-plants='.length));
    else if (!arg.startsWith('-') && !filepath) filepath = arg;
    else throw new Error('Usage: node validate.mjs <pack.json> [--draft] [--min-plants=N]');
  }
  if (!filepath) throw new Error('Usage: node validate.mjs <pack.json> [--draft] [--min-plants=N]');
  const pack = JSON.parse(await readFile(filepath, 'utf8'));
  assertValidPack(pack, options);
  console.log(`Valid Nature Explorer pack ${pack.release_id}: ${pack.plants.length} plants, ${pack.lessons.length} lessons, ${pack.scenarios.length} scenarios.`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
