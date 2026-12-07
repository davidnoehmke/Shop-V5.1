import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const bilingual = value => value && ['de','en'].every(key => typeof value[key] === 'string' && value[key].trim());
const continents = new Set(['north-america','south-america','europe','africa','asia','oceania','antarctica']);
const require = (condition, message) => { if (!condition) throw new Error(message); };
export function projectGeography(registry, pack, publication) {
  require(registry.schema_version === 1 && registry.kind === 'representative-region', 'Unsupported geography schema');
  require(registry.release_id === pack.release_id && registry.release_id === publication.release_id &&
    registry.source_content_sha256 === publication.source_content_sha256 &&
    /^[a-f0-9]{64}$/.test(registry.source_content_sha256), 'Geography must match the published release');
  const plants = new Map(pack.plants.map(plant => [plant.id,plant]));
  const sourceIds = new Set(pack.sources.map(source => source.id));
  const regionIds = new Set(), assigned = new Set();
  require(Array.isArray(registry.regions) && registry.regions.length > 0, 'No regions');
  for (const region of registry.regions) {
    require(slug(region.id) && !regionIds.has(region.id) && bilingual(region.label) && continents.has(region.continent), 'Invalid or duplicate region');
    regionIds.add(region.id);
    require(Number.isFinite(region.lat) && Math.abs(region.lat) <= 90 && Number.isFinite(region.lon) && Math.abs(region.lon) <= 180 &&
      Number.isFinite(region.zoom) && region.zoom >= 1 && region.zoom <= 3, 'Invalid representative coordinate');
    require(Array.isArray(region.plant_ids) && region.plant_ids.length > 0, 'Empty region');
    for (const id of region.plant_ids) {
      require(plants.has(id) && !assigned.has(id), 'Unknown or duplicate plant: '+id);
      assigned.add(id);
    }
  }
  require(assigned.size === plants.size, 'Every published plant needs one representative region');
  const summaries = pack.plants.map(({id, scientific_name, common_name, biome, family, native_range, source_ids}) => {
    require(bilingual(common_name) && bilingual(native_range) && source_ids.length && source_ids.every(id => sourceIds.has(id)), 'Invalid plant sources: '+id);
    return {id, scientific_name, common_name, biome, family, native_range, source_ids};
  });
  return { ...registry, plants: summaries, biomes: pack.biomes.map(({id,title}) => ({id,title})) };
}
async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !['--write','--check'].includes(args[0])) throw new Error('Use geography.mjs --write or --check');
  const read = async name => JSON.parse(await readFile(path.join(root,name),'utf8'));
  const result = projectGeography(await read('automation/nature-learning/geography-registry.json'),
    await read('assets/leaf-nature-learning-data.json'), await read('automation/nature-learning/publication.json'));
  const content = JSON.stringify(result)+'\n';
  const file = path.join(root,'assets/leaf-nature-plant-geography.json');
  if (args[0] === '--write') await writeFile(file,content);
  else require(await readFile(file,'utf8') === content,'Geography projection out of date');
  console.log(result.plants.length+' plants / '+result.regions.length+' representative regions');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => { console.error(error.message); process.exitCode = 1; });
