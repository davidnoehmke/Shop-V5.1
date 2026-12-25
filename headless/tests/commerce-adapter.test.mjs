import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {
  cartLinesToCheckoutItems,
  checkoutCopy,
  checkoutPath,
  resolveCommerceAdapter,
} from '../app/lib/commerce/adapter.ts';

test('commerce adapter defaults to Shopify and only switches when asked', () => {
  assert.equal(resolveCommerceAdapter(undefined), 'shopify');
  assert.equal(resolveCommerceAdapter('shopify'), 'shopify');
  assert.equal(resolveCommerceAdapter('stripe'), 'stripe');
  assert.equal(checkoutPath('de', 'shopify'), null);
  assert.equal(checkoutPath('de', 'stripe'), '/checkout');
  assert.equal(checkoutPath('en', 'stripe'), '/en/checkout');
});

test('cart lines become checkout identities without sending prices', () => {
  const items = cartLinesToCheckoutItems({
    lines: {
      nodes: [
        {
          quantity: 2,
          merchandise: {
            sku: 'BUNDLE-AGL-EASY',
            title: 'Default Title',
            product: {handle: 'aglaonema-easy-living-set'},
          },
        },
        {
          quantity: 1,
          parentRelationship: {parent: {id: 'parent'}},
          merchandise: {sku: 'CHILD', title: 'Child', product: {handle: 'child'}},
        },
      ],
    },
  });
  assert.deepEqual(items, [{
    sku: 'BUNDLE-AGL-EASY',
    handle: 'aglaonema-easy-living-set',
    variant_title: 'Default Title',
    quantity: 2,
  }]);
  assert.equal('price' in items[0], false);
});

test('German checkout copy uses du and stays calm', () => {
  const copy = checkoutCopy('de');
  assert.match(copy.handoffBody, /\bDu\b/);
  assert.match(copy.cancelBody, /\bDein\b|\bDu\b/);
  assert.doesNotMatch(copy.successBody, /jetzt kaufen|nur heute|sale/i);
});

test('Stripe success and cancel routes stay siblings of the checkout handoff', () => {
  const routes = readdirSync(new URL('../app/routes/', import.meta.url));
  assert.equal(routes.includes('checkout_.success.tsx'), true);
  assert.equal(routes.includes('checkout_.cancel.tsx'), true);
  assert.equal(routes.includes('en.checkout_.success.tsx'), true);
  assert.equal(routes.includes('en.checkout_.cancel.tsx'), true);
  assert.equal(routes.includes('checkout.success.tsx'), false);
  assert.equal(routes.includes('checkout.cancel.tsx'), false);
});

test('Liquid storefront and Shopify checkout seam stay free of Stripe secrets', () => {
  const themeFiles = ['layout/theme.liquid', 'sections/main-cart.liquid', 'assets/leaf-conversion-events.js'];
  for (const file of themeFiles) {
    const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /STRIPE_SECRET_KEY|sk_live_|rk_live_/);
  }
});
