const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync} = require('node:fs');
const {join, resolve} = require('node:path');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');

const source = resolve(__dirname, '../../supabase/functions/plant-photo-analysis-v2/contract.mjs');
const route = resolve(__dirname, '../../headless/app/routes/api.plant-analysis.tsx');
const mirror = resolve(__dirname, '../../headless/app/lib/plant-photo-contract.server.mjs');

test('headless photo contract is a byte-identical deployment copy of the canonical Supabase contract', () => {
  assert.ok(readFileSync(source).equals(readFileSync(mirror)),
    'Refresh headless/app/lib/plant-photo-contract.server.mjs from the Supabase contract');
});

test('photo validation is importable from a headless-only source tree and retains safety limits', async () => {
  const original = readFileSync(route, 'utf8');
  const importPath = original.match(/\bfrom\s+['"](\.\.\/lib\/plant-photo-contract\.server\.mjs)['"]/);
  assert.ok(importPath, 'The route must use the headless-local contract');
  assert.doesNotMatch(original, /\.\.\/\.\.\/\.\.\/supabase\/functions\/plant-photo-analysis-v2\/contract\.mjs/);
  const root = mkdtempSync(join(tmpdir(), 'leaf-photo-headless-'));
  try {
    const routeDir = join(root, 'app', 'routes');
    const libDir = join(root, 'app', 'lib');
    mkdirSync(routeDir, {recursive: true});
    mkdirSync(libDir, {recursive: true});
    const target = resolve(routeDir, importPath[1]);
    copyFileSync(mirror, target);
    const {readBoundedJson, validatePhotoRequest, validateReport, MAX_BODY_BYTES} = await import(pathToFileURL(target).href);
    assert.equal(MAX_BODY_BYTES, 3_300_000);
    assert.throws(() => validatePhotoRequest({consent: false}), /consent_required/);
    assert.throws(() => validateReport({quality: 'invented'}), /invalid_model_output/);
    const report = {quality: 'sufficient', summary: 'Test', identification: [], observations: [], possibleCauses: [], nextSteps: [], followUpQuestions: [], limitations: []};
    assert.deepEqual(validateReport(report), report);
    const request = body => new Request('https://example.invalid/photo', {
      method: 'POST', headers: {'content-type': 'application/json'}, body,
    });
    assert.deepEqual(await readBoundedJson(request('{"ok":true}')), {ok: true});
    await assert.rejects(readBoundedJson(request(' '.repeat(MAX_BODY_BYTES + 1))), /payload_too_large/);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});
