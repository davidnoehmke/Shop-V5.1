import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectGeography} from './geography.mjs';
const read = path => JSON.parse(readFileSync(path,'utf8'));
const registry=read('automation/nature-learning/geography-registry.json');
const pack=read('assets/leaf-nature-learning-data.json');
const publication=read('automation/nature-learning/publication.json');
test('geography is a complete release-bound projection with representative regions',()=>{
 const actual=projectGeography(registry,pack,publication);
 assert.equal(JSON.stringify(actual)+'\n',readFileSync('assets/leaf-nature-plant-geography.json','utf8'));
 assert.equal(actual.plants.length,pack.plants.length);
 assert.equal(new Set(actual.regions.flatMap(r=>r.plant_ids)).size,pack.plants.length);
 assert.equal(actual.kind,'representative-region');
 for(const p of actual.plants)assert.deepEqual(p.native_range,pack.plants.find(x=>x.id===p.id).native_range);
});
test('geography rejects stale releases, duplicate or unassigned plants and invalid coordinates',()=>{
 for(const alter of [
  r=>{r.release_id='stale-release'},
  r=>{r.regions[0].lat=91},
  r=>{r.regions[0].plant_ids.push(r.regions[1].plant_ids[0])},
  r=>{r.regions[0].plant_ids.pop()},
  r=>{r.regions[0].plant_ids[0]='unknown-plant'}
 ]){
  const copy=structuredClone(registry);alter(copy);
  assert.throws(()=>projectGeography(copy,pack,publication));
 }
});
test('Google 3D is off by default, lazy and explicitly opened',()=>{
 const section=readFileSync('sections/leaf-soil-globe.liquid','utf8');
 const schema=JSON.parse(section.split('{% schema %}')[1].split('{% endschema %}')[0]);
 assert.equal(schema.settings.find(x=>x.id==='google_3d_enabled').default,false);
 assert.match(section,/section\.settings\.google_3d_enabled and section\.settings\.google_maps_browser_key != blank/);
 const globe=readFileSync('assets/leaf-soil-globe.js','utf8');
 const adapter=readFileSync('assets/leaf-nature-google-3d.js','utf8');
 assert.match(globe,/geoButton\(copy\.satellite,async\(\)=>/);
 assert.match(globe,/await import\(host\.dataset\.google3dModule\)/);
 assert.match(adapter,/new URL\('https:\/\/maps\.googleapis\.com\/maps\/api\/js'\)/);
 assert.match(adapter,/importLibrary\('maps3d'\)/);
 assert.match(adapter,/prefers-reduced-motion/);
 assert.match(adapter,/gmp-error/);
 assert.doesNotMatch(section,/maps\.googleapis\.com/);
 assert.doesNotMatch(adapter,/AIza[0-9A-Za-z_-]{20,}/);
});
