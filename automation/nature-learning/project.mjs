import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertValidPack} from './validate.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const languages = ['de', 'en'];
const words = {
  de: {
    heading: 'Das veröffentlichte Naturwissen zum Nachlesen', summary: 'Alle Texte und Quellen – auch ohne interaktive Ansicht',
    intro: '50 Pflanzen, vier Lernstufen und erklärte Szenarien: frei zugänglich, ohne Anmeldung. Die Lernstufen beschreiben die Tiefe einer Erklärung und sind keine Prüfung oder Altersfreigabe.',
    levels: 'Vier Wege in die Tiefe', plants: 'Pflanzenatlas', lessons: 'Lerneinheiten', scenarios: 'Szenarien verstehen', paths: 'Lernpfade', glossary: 'Glossar', sources: 'Quellenverzeichnis',
    family: 'Familie', origin: 'Natürliches Verbreitungsgebiet', habitat: 'Lebensraum als Lernzuordnung', adaptations: 'Anpassungen', observation: 'Beobachtungsaufgabe', misconception: 'Genauer hingeschaut',
    quiz: 'Verständnisfrage', answer: 'Antwort und Erklärung', evidence: 'Quellen und Einordnung', before: 'Hilfreiches Vorwissen', minutes: 'Minuten Lesezeit, geschätzt',
    assumptions: 'Annahmen', limits: 'Grenzen', question: 'Weiterdenken', narration: 'Erklärung zum Anhören und Lesen', zone: 'Illustrative Kartenzone',
    model: 'Qualitatives Lernmodell: Die animierten Zustände erläutern Mechanismen. Sie sind keine berechnete Klima- oder Zukunftsprognose. Kartenkoordinaten bezeichnen einen Ausschnitt, keinen Messpunkt.',
    observationKind: 'Beobachtung', projectionKind: 'Modellprojektion', hypothesisKind: 'Hypothese',
    ingredients: 'Bezug zu Substratbestandteilen', ingredientNote: 'Optionale Vertiefung zur Topfkultur. Ein Naturstandort ist kein fertiges Mischrezept; die folgenden Links führen zu Bestandteilen im Sortiment.',
    published: 'Veröffentlicht', sourceDate: 'Quelle geprüft am', release: 'Ausgabe', related: 'Mit Pflanzen weiterlernen',
    description: 'Freier Nature Explorer mit 50 Pflanzenprofilen, vier Lernstufen, zwölf Lerneinheiten und fünf erklärten Szenarien zu Klima, Boden und Ökosystemen.',
  },
  en: {
    heading: 'Read the published nature knowledge', summary: 'All text and sources – also without the interactive view',
    intro: '50 plants, four learning depths and explained scenarios: freely accessible without an account. Learning depths describe the detail of an explanation, not an examination or age rating.',
    levels: 'Four ways to go deeper', plants: 'Plant atlas', lessons: 'Lessons', scenarios: 'Understanding scenarios', paths: 'Learning paths', glossary: 'Glossary', sources: 'Source directory',
    family: 'Family', origin: 'Native distribution', habitat: 'Habitat as a learning association', adaptations: 'Adaptations', observation: 'Observation activity', misconception: 'A closer look',
    quiz: 'Understanding question', answer: 'Answer and explanation', evidence: 'Sources and context', before: 'Helpful background', minutes: 'minutes estimated reading time',
    assumptions: 'Assumptions', limits: 'Limits', question: 'Think further', narration: 'Explanation to listen to and read', zone: 'Illustrative map area',
    model: 'Qualitative teaching model: the animated states explain mechanisms. They are not calculated climate or future forecasts. Map coordinates locate an area, not a measurement site.',
    observationKind: 'Observation', projectionKind: 'Model projection', hypothesisKind: 'Hypothesis',
    ingredients: 'Connections to growing-media ingredients', ingredientNote: 'Optional further learning about container growing. A natural habitat is not a ready-made potting recipe; these links lead to ingredients in the shop.',
    published: 'Published', sourceDate: 'Source checked on', release: 'Release', related: 'Continue learning with plants',
    description: 'Free Nature Explorer with 50 plant profiles, four learning depths, twelve lessons and five explained scenarios about climate, soil and ecosystems.',
  },
};

const html = value => String(value ?? '').replace(/[&<>"'{}]/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '{': '&#123;', '}': '&#125;'}[char]));
const jsonScript = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/\{\{/g, '\\u007b\\u007b').replace(/\{%/g, '\\u007b%');
const digest = value => createHash('sha256').update(value).digest('hex');
const anchor = (kind, id) => `nature-${kind}-${id}`;

/** Generate read-only Shopify projections from one validated Supabase publication. */
export function projectFiles(pack, sourceContentSha256) {
  assertValidPack(pack);
  if (!/^[a-f0-9]{64}$/.test(sourceContentSha256 || '')) throw new Error('The Supabase publication content_sha256 is required.');
  const files = new Map();
  const data = JSON.stringify(pack) + '\n';
  files.set('assets/leaf-nature-learning-data.json', data);
  const header = `{% comment %}Generated from Supabase publication ${pack.release_id}. Edit the draft in Supabase; regenerate with automation/nature-learning/project.mjs.{% endcomment %}\n`;
  const sources = new Map(pack.sources.map(item => [item.id, item]));
  const plants = new Map(pack.plants.map(item => [item.id, item]));
  const lessons = new Map(pack.lessons.map(item => [item.id, item]));
  const scenarios = new Map(pack.scenarios.map(item => [item.id, item]));
  const biomes = new Map(pack.biomes.map(item => [item.id, item]));

  for (const language of languages) {
    const w = words[language];
    const local = value => value[language];
    const prefix = language === 'en' ? '/en' : '';
    const canonical = `https://leaferservice.com${prefix}/pages/nature-explorer`;
    const p = value => `<p>${html(value)}</p>`;
    const list = values => `<ul>${values.map(value => `<li>${html(local(value))}</li>`).join('')}</ul>`;
    const refs = ids => `<p class="nature-learning__source-line">${html(w.evidence)}: ${[...new Set(ids)].map(id => {
      const source = sources.get(id);
      return `<a href="${html(source.url)}" rel="noopener noreferrer" target="_blank">${html(source.publisher)} – ${html(source.label)}</a>`;
    }).join('; ')}.</p>`;
    const itemLinks = (ids, map, kind, label) => ids.length ? `<p>${html(label)}: ${ids.map(id => `<a href="#${anchor(kind, id)}">${html(kind === 'plant' ? map.get(id).scientific_name : local(map.get(id).title))}</a>`).join(' · ')}</p>` : '';
    const levels = item => item.levels.map(level => `<section><h5>${html(local(level.title))}</h5>${p(local(level.text))}${refs(level.source_ids)}</section>`).join('');
    const quiz = item => `<section><h5>${html(w.quiz)}</h5>${p(local(item.question))}<ol>${item.options.map(option => `<li>${html(local(option))}</li>`).join('')}</ol><details><summary>${html(w.answer)}</summary>${p(local(item.options[item.correct_index]))}${p(local(item.explanation))}</details></section>`;
    const ingredients = item => item.related_ingredients?.length ? `<aside><h5>${html(w.ingredients)}</h5>${p(w.ingredientNote)}<ul>${item.related_ingredients.map(link => `<li><a href="${prefix}${html(link.path)}">${html(local(link.label))}</a></li>`).join('')}</ul></aside>` : '';
    const plantMarkup = plant => `<details id="${anchor('plant', plant.id)}"><summary><span>${html(local(plant.common_name))}</span> · <em translate="no">${html(plant.scientific_name)}</em></summary><article><h4>${html(local(plant.common_name))} – <em translate="no">${html(plant.scientific_name)}</em></h4>${p(local(plant.summary))}<dl><dt>${w.family}</dt><dd>${html(plant.family)}</dd><dt>${w.origin}</dt><dd>${html(local(plant.native_range))}</dd><dt>${w.habitat}</dt><dd>${html(local(biomes.get(plant.biome).title))}</dd></dl><h5>${w.adaptations}</h5>${list(plant.adaptations)}${levels(plant)}<h5>${w.observation}</h5>${p(local(plant.observation))}<h5>${w.misconception}</h5>${p(local(plant.misconception))}${quiz(plant.quiz)}${ingredients(plant)}${refs(plant.source_ids)}</article></details>`;
    const plantChunks = [];
    for (let start = 0; start < pack.plants.length; start += 25) {
      const name = `leaf-nature-learning-plants-${language}-${start / 25 + 1}`;
      files.set(`snippets/${name}.liquid`, header + pack.plants.slice(start, start + 25).map(plantMarkup).join('\n') + '\n');
      plantChunks.push(`{% render '${name}' %}`);
    }
    const lessonMarkup = item => `<details id="${anchor('lesson', item.id)}"><summary>${html(local(item.title))}</summary><article><h4>${html(local(item.title))}</h4>${p(local(item.summary))}${p(`${item.estimated_minutes} ${w.minutes}`)}${itemLinks(item.prerequisite_ids, lessons, 'lesson', w.before)}${levels(item)}${quiz(item.quiz)}${itemLinks(item.plant_ids, plants, 'plant', w.related)}${ingredients(item)}${refs(item.source_ids)}</article></details>`;
    const evidence = kind => ({observation: w.observationKind, 'model-projection': w.projectionKind, hypothesis: w.hypothesisKind}[kind]);
    const scenarioMarkup = scenario => `<details id="${anchor('scenario', scenario.id)}"><summary>${html(local(scenario.title))}</summary><article><h4>${html(local(scenario.title))}</h4>${p(local(scenario.summary))}${p(w.model)}<h5>${w.assumptions}</h5>${list(scenario.assumptions)}<h5>${w.limits}</h5>${list(scenario.limits)}${scenario.variants.map(variant => `<section><h5>${html(local(variant.label))} · ${html(evidence(variant.evidence_kind))}</h5>${p(local(variant.timeline_label))}${p(local(variant.description))}${p(`${w.zone}: ${local(variant.zone.label)}`)}<h6>${w.narration}</h6>${p(local(variant.narration))}${variant.changes.map(change => `<h6>${html(local(change.label))}</h6>${p(local(change.text))}${p(local(change.evidence))}${refs(change.source_ids)}`).join('')}${itemLinks(variant.plant_ids, plants, 'plant', w.related)}<h6>${w.question}</h6>${p(local(variant.question))}</section>`).join('')}${ingredients(scenario)}${refs(scenario.source_ids)}</article></details>`;
    const scenarioChunks = [];
    if (pack.scenarios.length <= 5) scenarioChunks.push(pack.scenarios.map(scenarioMarkup).join('\n'));
    else for (let start=0; start<pack.scenarios.length; start+=5) {
      const name = `leaf-nature-learning-scenarios-${language}-${start/5+1}`;
      files.set(`snippets/${name}.liquid`, header + pack.scenarios.slice(start,start+5).map(scenarioMarkup).join('\n') + '\n');
      scenarioChunks.push(`{% render '${name}' %}`);
    }
    const paths = pack.pathways.map(item => `<details><summary>${html(local(item.title))}</summary>${p(local(item.summary))}${itemLinks(item.lesson_ids, lessons, 'lesson', w.lessons)}${itemLinks(item.plant_ids, plants, 'plant', w.plants)}${itemLinks(item.scenario_ids, scenarios, 'scenario', w.scenarios)}</details>`).join('\n');
    const glossary = pack.glossary.map(item => `<details><summary>${html(local(item.term))}</summary>${p(local(item.definition))}${refs(item.source_ids)}</details>`).join('\n');
    const sourceList = pack.sources.map(source => `<li><a href="${html(source.url)}" rel="noopener noreferrer" target="_blank">${html(source.label)}</a> – ${html(source.publisher)}. ${html(w.sourceDate)}: <time datetime="${source.accessed}">${source.accessed}</time>. ${html(local(source.note))}</li>`).join('\n');
    const content = `<details class="nature-learning__fallback" open><summary>${html(w.summary)}</summary><h2>${html(w.heading)}</h2>${p(w.intro)}<p>${html(w.release)}: <span translate="no">${pack.release_id}</span> · ${html(w.published)}: <time datetime="${html(pack.published_at)}">${pack.published_at.slice(0, 10)}</time></p><h3>${w.levels}</h3><ol>${pack.levels.map(level => `<li>${html(local(level.title))}</li>`).join('')}</ol><h3>${w.paths}</h3>${paths}<h3>${w.lessons}</h3>${pack.lessons.map(lessonMarkup).join('\n')}<h3>${w.plants}</h3>${plantChunks.join('\n')}<h3>${w.scenarios}</h3>${scenarioChunks.join('\n')}<h3>${w.glossary}</h3>${glossary}<details><summary>${w.sources} (${pack.sources.length})</summary><ol>${sourceList}</ol></details></details>\n`;
    files.set(`snippets/leaf-nature-learning-overview-${language}.liquid`, header + content);

    const resource = {
      '@context': 'https://schema.org', '@type': 'LearningResource', '@id': `${canonical}#learning-resource`,
      url: `${canonical}#NatureLearning`, name: 'LEAF Nature Explorer', description: pack.scenarios.length === 5 ? w.description : (language === 'de' ? `Freier Nature Explorer mit ${pack.plants.length} Pflanzenprofilen, vier Lernstufen, ${pack.lessons.length} Lerneinheiten und ${pack.scenarios.length} erklärten Szenarien zu Klima, Boden und Ökosystemen.` : `Free Nature Explorer with ${pack.plants.length} plant profiles, four learning depths, ${pack.lessons.length} lessons and ${pack.scenarios.length} explained scenarios about climate, soil and ecosystems.`),
      inLanguage: language, isAccessibleForFree: true, learningResourceType: language === 'de' ? 'Interaktiver Lernatlas' : 'Interactive learning atlas',
      educationalLevel: pack.levels.map(level => local(level.title)), datePublished: pack.published_at,
      version: pack.release_id, provider: {'@type': 'Organization', name: 'LEAFerservice', url: 'https://leaferservice.com'},
      citation: [...new Set(pack.sources.map(source => source.url))],
      hasPart: [
        ...pack.plants.map(plant => ({'@type': 'LearningResource', '@id': `${canonical}#${anchor('plant', plant.id)}`, url: `${canonical}#${anchor('plant', plant.id)}`, name: `${local(plant.common_name)} (${plant.scientific_name})`, description: local(plant.summary), inLanguage: language, isAccessibleForFree: true, about: {'@type': 'Taxon', name: plant.scientific_name, taxonRank: 'species'}, citation: plant.source_ids.map(id => sources.get(id).url)})),
        ...['lessons', 'scenarios'].flatMap(kind => pack[kind].map(item => ({'@type': 'LearningResource', '@id': `${canonical}#${anchor(kind === 'lessons' ? 'lesson' : 'scenario', item.id)}`, url: `${canonical}#${anchor(kind === 'lessons' ? 'lesson' : 'scenario', item.id)}`, name: local(item.title), description: local(item.summary), inLanguage: language, isAccessibleForFree: true, citation: item.source_ids.map(id => sources.get(id).url)}))),
      ],
    };
    files.set(`snippets/leaf-nature-learning-schema-${language}.liquid`, header + `<script type="application/ld+json" data-nature-learning-schema>${jsonScript(resource)}</script>\n`);
  }
  files.set('snippets/leaf-nature-learning-overview.liquid', header + `{% if request.locale.iso_code == 'en' %}\n  {% render 'leaf-nature-learning-overview-en' %}\n  {% render 'leaf-nature-learning-schema-en' %}\n{% else %}\n  {% render 'leaf-nature-learning-overview-de' %}\n  {% render 'leaf-nature-learning-schema-de' %}\n{% endif %}\n`);
  const manifest = {schema_version: 1, release_id: pack.release_id, published_at: pack.published_at, source: 'public.nature_learning_public_releases', source_content_sha256: sourceContentSha256, files: Object.fromEntries([...files].map(([name, value]) => [name, {sha256: digest(value), bytes: Buffer.byteLength(value)}]))};
  files.set('automation/nature-learning/publication.json', JSON.stringify(manifest, null, 2) + '\n');
  for (const [filename, value] of files) {
    if (filename.endsWith('.liquid') && Buffer.byteLength(value) > 256 * 1024) throw new Error(`Shopify Liquid file limit exceeded: ${filename}`);
  }
  return files;
}

async function main() {
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--input') { if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error('--input needs a publication JSON file.'); index += 1; }
    else if (!['--write', '--check'].includes(args[index])) throw new Error('Use --input publication.json --write, or --check.');
  }
  if (args.includes('--write') && args.includes('--check')) throw new Error('Choose --write or --check.');
  const inputIndex = args.indexOf('--input');
  const input = JSON.parse(await readFile(inputIndex >= 0 ? args[inputIndex + 1] : path.join(root, 'assets/leaf-nature-learning-data.json'), 'utf8'));
  const pack = input.snapshot || input;
  if (input.snapshot && (input.release_id !== pack.release_id || input.schema_version !== pack.schema_version || Date.parse(input.published_at) !== Date.parse(pack.published_at))) throw new Error('Publication envelope and snapshot metadata do not match.');
  const sourceHash = input.content_sha256 || JSON.parse(await readFile(path.join(root, 'automation/nature-learning/publication.json'), 'utf8')).source_content_sha256;
  const files = projectFiles(pack, sourceHash);
  const errors = [];
  for (const [filename, value] of files) {
    const absolute = path.join(root, filename);
    if (args.includes('--write')) { await mkdir(path.dirname(absolute), {recursive: true}); await writeFile(absolute, value); }
    else {
      try { if (await readFile(absolute, 'utf8') !== value) errors.push(filename); } catch { errors.push(filename); }
    }
  }
  if (errors.length) throw new Error(`Publication projections are out of date: ${errors.join(', ')}`);
  process.stdout.write(`${args.includes('--write') ? 'Generated' : 'Verified'} ${files.size} files for ${pack.release_id}: ${pack.plants.length} plants, ${pack.lessons.length} lessons, ${pack.scenarios.length} scenarios.\n`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
