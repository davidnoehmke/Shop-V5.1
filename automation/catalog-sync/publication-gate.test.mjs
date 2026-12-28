import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewProductPublications, buildPublicationReviewSql} from './publication-gate.mjs';

const ids = [1,2,3,4,5].map(x => `gid://shopify/Product/${x}`);
const node = (index, status, onlineStoreUrl) => ({id:ids[index], status, onlineStoreUrl});
const response = {data:{nodes:[node(0,'ACTIVE','https://shop.example/products/a'),node(1,'DRAFT',null),node(2,'ACTIVE',null),null,node(4,'ARCHIVED','https://shop.example/products/e')]}};

test('only confirmed active, online HTTPS products are eligible', () => {
  assert.deepEqual(reviewProductPublications(ids,[{ids,response}]).map(x=>x.eligible),[true,false,false,false,false]);
});
test('partial, misordered, duplicate and errored catalog reads fail closed', () => {
  assert.throws(()=>reviewProductPublications(ids,[{ids,response:{errors:[{}],...response}}]), /incomplete/);
  assert.throws(()=>reviewProductPublications(ids,[{ids:ids.slice(0,1),response:{data:{nodes:[response.data.nodes[0]]}}}]), /incomplete/);
  assert.throws(()=>reviewProductPublications(ids,[{ids,response:{data:{nodes:[...response.data.nodes].reverse()}}}]), /identity/);
  assert.throws(()=>reviewProductPublications([...ids,ids[0]],[]), /duplicate/);
});
test('reconciliation SQL scopes writes to reviewed membership and rejects unsafe identifiers', () => {
  const sql = buildPublicationReviewSql(reviewProductPublications(ids,[{ids,response}]));
  assert.match(sql,/LOCK TABLE public\.storefront_product_content IN SHARE MODE/);
  assert.match(sql,/Catalog changed; rescan/);
  assert.match(sql,/ON CONFLICT\(product_gid\) DO NOTHING/);
  assert.match(sql,/DELETE FROM private\.storefront_product_publications/);
  assert.doesNotMatch(sql,/UPDATE public\.|DELETE FROM public\./);
  assert.throws(()=>buildPublicationReviewSql([{id:"gid://shopify/Product/1'); DROP TABLE x;--",eligible:true}]),/invalid/);
});
