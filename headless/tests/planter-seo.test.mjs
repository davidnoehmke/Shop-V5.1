import test from 'node:test';
import assert from 'node:assert/strict';
import {isPlanterCollection, isPlanterPage, planterSeo} from '../app/lib/planter-seo.ts';

test('planter SEO is scoped to the approved resources', () => {
  assert.equal(isPlanterCollection('pflanzgefasse'), true);
  assert.equal(isPlanterCollection('venso'), false);
  for (const handle of ['leafers-pflanzgefasse','elho-pflanzgefaesse','lechuza-pflanzgefaesse']) assert.equal(isPlanterPage(handle), true);
  assert.equal(isPlanterPage('contact'), false);
});
test('canonical SEO wins, without a duplicate brand suffix', () => {
  assert.deepEqual(planterSeo({title:'Pflanzgefäße',seo:{title:'Pflanzgefäße | LEAFerservice',description:'Gefäße für Zimmerpflanzen.'}}),[{title:'Pflanzgefäße | LEAFerservice'},{name:'description',content:'Gefäße für Zimmerpflanzen.'}]);
  assert.deepEqual(planterSeo({title:'Gefäße',description:'Beschreibung'}),[{title:'Gefäße | LEAFerservice'},{name:'description',content:'Beschreibung'}]);
});
