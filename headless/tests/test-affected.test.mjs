import assert from 'node:assert/strict';
import {test} from 'node:test';
import {selectTests} from '../scripts/test-affected.mjs';

test('isolated light change selects its test', () => {
  assert.deepEqual(selectTests(['headless/app/lib/light-energy.ts']), ['tests/light-energy.test.mjs']);
});
test('isolated substrate and light changes select both tests once', () => {
  assert.deepEqual(selectTests(['headless/app/lib/substrate-mix.ts','headless/app/lib/light-energy.ts','headless/app/lib/substrate-mix.ts']), ['tests/substrate-mix.test.mjs','tests/light-energy.test.mjs']);
});
test('shared or unknown changes fall back to full suite', () => {
  for (const path of ['headless/app/root.tsx','headless/package-lock.json','.github/workflows/headless-pilot.yml','headless/tests/light-energy.test.mjs']) {
    assert.equal(selectTests(['headless/app/lib/light-energy.ts',path]), null);
  }
});
test('theme-only changes do not select headless tests', () => {
  assert.deepEqual(selectTests(['templates/index.json']), []);
});
