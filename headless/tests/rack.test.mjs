import test from 'node:test';
import assert from 'node:assert/strict';
import {models, packs, valid} from '../app/lib/rack.ts';
import products from '../app/lib/rack-images.json' with {type: 'json'};
test('32 unique variants and credited product photos', () => {
  assert.equal(new Set(products.map((p) => p.variant)).size, 32);
  products.forEach((p, i) => {
    assert.equal(new URL(p.image).hostname, 'cdn.shopify.com');
    if (i > 1) assert.ok(p.author && p.source && p.license);
  });
});
for (const [model, s] of models.entries())
  test(s.name + ' pack boundaries and invalid plans', () => {
    for (let i = 2; i < 32; i++)
      for (let n = 0; n <= s.slots * s.levels; n++) {
        const rows = Array.from({length: s.levels}, (_, j) =>
          Array(Math.max(0, Math.min(s.slots, n - j * s.slots))).fill(i),
        );
        const result = packs({model, rows});
        assert.equal(result[0].id, model);
        assert.equal(result[0].quantity, 1);
        assert.equal(result[1]?.quantity || 0, Math.ceil(n / 10));
      }
    for (const v of [-1, 0, 1, 32, 1.3, '2', null])
      assert.equal(valid({model, rows: Array(s.levels).fill([v])}), false);
    assert.equal(
      valid({model, rows: Array(s.levels).fill(Array(s.slots + 1).fill(3))}),
      false,
    );
    assert.equal(valid({model, rows: []}), false);
  });
test('different varieties round separately', () =>
  assert.deepEqual(
    packs({model: 0, rows: [[2, 3], [2], [], [], []]}).map((x) => x.quantity),
    [1, 1, 1],
  ));
