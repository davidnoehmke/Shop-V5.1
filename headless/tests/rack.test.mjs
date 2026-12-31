import test from 'node:test';
import assert from 'node:assert/strict';
import {
  models,
  packs,
  valid,
  validCustom,
  blankPlan,
  readCustomCatalog,
} from '../app/lib/rack.ts';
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

const own = {
  manufacturer: 'Test',
  name: 'Custom',
  width: 90,
  depth: 40,
  height: 160,
  levels: 1,
  slots: 8,
  watts: 20,
};
test('custom racks are shareable but never commerce lines', () => {
  const plan = blankPlan(2, own);
  assert.equal(valid(plan), true);
  assert.deepEqual(packs(plan), []);
  plan.rows[0] = [2, 2, 3];
  assert.deepEqual(packs(plan), [
    {id: 2, count: 2, quantity: 1},
    {id: 3, count: 1, quantity: 1},
  ]);
  assert.equal(valid(JSON.parse(JSON.stringify(plan))), true);
  assert.equal(valid({...plan, model: 0}), false);
  assert.equal(valid({...plan, lights: [true, false]}), false);
  assert.equal(valid({...plan, rows: [[0]]}), false);
});
test('custom catalogue bounds and invalid shared plans fail closed', () => {
  for (const patch of [
    {width: 0},
    {depth: Infinity},
    {levels: 0},
    {slots: 999},
    {height: '160'},
    {name: ''},
    {watts: -1},
    {url: 'javascript:alert(1)'},
    {url: 'https://user:pass@example.com'},
    {price: Infinity},
    {price: -1},
  ]) {
    assert.equal(validCustom({...own, ...patch}), false);
    assert.equal(
      valid({model: 2, custom: {...own, ...patch}, rows: [[]]}),
      false,
    );
  }
  assert.equal(valid({model: 2, rows: [[]]}), false);
  assert.equal(valid(null), false);
  assert.deepEqual(readCustomCatalog('invalid'), []);
  assert.equal(
    readCustomCatalog(JSON.stringify([own, {}, ...Array(25).fill(own)])).length,
    20,
  );
});

test('measured space compares widths, heights, depths and clearance without off-by-one', async () => {
  const {compareRackFit, validSpace} = await import('../app/lib/rack.ts');
  assert.deepEqual(
    compareRackFit({width: 125, depth: 35, height: 150, gap: 5}, models[0]),
    {max: 2, occupied: 125, remaining: 0, positions: 30, planned: 2},
  );
  assert.equal(
    compareRackFit({width: 124, depth: 35, height: 150, gap: 5}, models[0]).max,
    1,
  );
  assert.equal(
    compareRackFit({width: 125, depth: 34, height: 150, gap: 5}, models[0]).max,
    0,
  );
  assert.equal(
    compareRackFit({width: 125, depth: 35, height: 149, gap: 5}, models[0]).max,
    0,
  );
  assert.equal(
    compareRackFit({width: 125, depth: 35, height: 150, gap: 5}, models[1]).max,
    2,
  );
  assert.equal(
    compareRackFit({width: 1999, depth: 100, height: 250, gap: 0}, models[1])
      .planned,
    10,
  );
  assert.equal(
    compareRackFit({width: 100, depth: 30, height: 150, gap: -1}, models[1]),
    null,
  );
  assert.equal(validSpace({width: NaN, depth: 30, height: 150, gap: 0}), false);
});
test('explicit repeat count adds matching rack variants and rounds plants globally per cultivar', () => {
  const plan = blankPlan(0);
  plan.rackCount = 3;
  plan.rows[0] = [2, 2, 3];
  plan.rows[1] = [2, 2];
  assert.deepEqual(packs(plan), [
    {id: 0, count: 3, quantity: 3},
    {id: 2, count: 12, quantity: 2},
    {id: 3, count: 3, quantity: 1},
  ]);
  for (const rackCount of [0, 11, -1, 1.2, '2', null, Infinity])
    assert.equal(valid({...plan, rackCount}), false);
  const custom = blankPlan(2, own);
  custom.rackCount = 4;
  custom.rows[0] = [2, 2, 2];
  assert.deepEqual(packs(custom), [{id: 2, count: 12, quantity: 2}]);
  assert.deepEqual(packs({...plan, rackCount: undefined})[0], {
    id: 0,
    count: 1,
    quantity: 1,
  });
});
