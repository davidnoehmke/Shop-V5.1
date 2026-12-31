import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {readBoundedJson, validatePhotoRequest, validateReport, MAX_BODY_BYTES} from '../app/lib/plant-photo-contract.server.mjs';

const local = new URL('../app/lib/plant-photo-contract.server.mjs', import.meta.url);
const canonical = new URL('../../supabase/functions/plant-photo-analysis-v2/contract.mjs', import.meta.url);

test('Headless route imports the self-contained server contract', () => {
  const route = readFileSync(new URL('../app/routes/api.plant-analysis.tsx', import.meta.url), 'utf8');
  assert.match(route, /from ['"]\.\.\/lib\/plant-photo-contract\.server\.mjs['"]/);
  assert.doesNotMatch(route, /from ['"]\.\.\/\.\.\/\.\.\/supabase\//);
});

test('Headless contract is a byte-for-byte mirror of the canonical Supabase contract', () => {
  // When the canonical Edge contract changes, update the checked-in mirror too.
  assert.deepEqual(readFileSync(local), readFileSync(canonical), 'Copy the canonical contract into headless/app/lib before merging');
});

test('Headless validation accepts valid data and fails closed on malformed requests and reports', async () => {
  const bytes = new Uint8Array(120);
  bytes.set([255,216,255,192,0,17,8,1,0,1,0,3]);
  bytes.set([255,217],118);
  const input = {consent:true, mode:'identify', locale:'de', context:' Test ', images:['data:image/jpeg;base64,' + Buffer.from(bytes).toString('base64')]};
  const request = new Request('https://example.test', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(input)});
  assert.equal(validatePhotoRequest(await readBoundedJson(request)).context, 'Test');
  assert.throws(() => validatePhotoRequest({...input,consent:false}), /consent_required/);
  assert.throws(() => validatePhotoRequest({...input, images:['https://example.test/photo.jpg']}), /invalid_image/);
  const report = {quality:'unusable',summary:'Photo too blurry',identification:[],observations:[],possibleCauses:[],nextSteps:[],followUpQuestions:[],limitations:[]};
  assert.deepEqual(validateReport(report), report);
  assert.throws(() => validateReport({...report,extra:'unexpected'}), /invalid_model_output/);
  const oversized = new Request('https://example.test', {method:'POST',headers:{'Content-Type':'application/json','Content-Length':String(MAX_BODY_BYTES+1)},body:'{}'});
  await assert.rejects(readBoundedJson(oversized), /payload_too_large/);
});
