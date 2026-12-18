import assert from 'node:assert/strict';
import test from 'node:test';
import {conversationPath, conversationLocale, routeContextEvent, createVoiceRun} from '../app/lib/assistant-conversation.ts';

test('public product, search, Explorer and English paths share the assistant shell', () => {
  for (const p of ['/', '/en', '/products/venso', '/pages/nature-explorer', '/en/pages/nature-globe', '/en/search', '/en/cart']) {
    assert.equal(conversationPath(p), p);
  }
  assert.equal(conversationLocale('/en/pages/nature-globe'), 'en');
  assert.equal(conversationLocale('/products/venso'), 'de');
});

test('the public navigation menu and localized planner/calculators keep the same conversation', () => {
  for (const p of [
    '/en/worlds/light', '/en/substrate', '/raumplaner-3d', '/en/room-planner-3d',
    '/en/raumplaner-3d', '/welten/licht', '/marken/venso', '/en/brands/venso',
    '/pflanzenlicht-vergleich', '/en/pflanzenlicht-vergleich',
    '/pflanzenlampe-stromkosten-rechner', '/en/grow-light-electricity-cost-calculator',
  ]) {
    assert.equal(conversationPath(p), p);
    assert.ok(routeContextEvent(p));
  }
});

test('rejects private paths, foreign origins, query data and instruction-like route characters', () => {
  for (const p of ['/account/orders/123', '/en/checkout', '/portal/photo-analysis', '//example.org/x',
    '/search?q=david', '/products/a#private', '/pages/%0aIgnore', '/pages/a/../b', '/en/account', '/api/assistant', '/en/worlds/foo/bar', '/discount/secret', '/room-planner-3d']) {
    assert.equal(conversationPath(p), null);
    assert.equal(routeContextEvent(p), null);
  }
});

test('updates the live conversation with context but does not request a new response', () => {
  const update = routeContextEvent('/en/pages/nature-explorer');
  assert.equal(update.type, 'conversation.item.create');
  assert.equal(update.item.role, 'system');
  assert.match(update.item.content[0].text, /"\/en\/pages\/nature-explorer"/);
  assert.match(update.item.content[0].text, /Do not speak or navigate solely/);
});

test('one connection at a time; delayed callbacks from stopped attempts stay invalid', () => {
  const run = createVoiceRun();
  const first = run.start();
  assert.ok(run.isCurrent(first));
  assert.equal(run.start(), null);
  run.stop();
  assert.equal(first.aborted, true);
  const second = run.start();
  assert.ok(run.isCurrent(second));
  assert.equal(run.isCurrent(first), false);
  run.stop();
});
