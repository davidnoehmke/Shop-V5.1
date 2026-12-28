import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  automaticTaxEnabled,
  buildCheckoutSessionParams,
  buildIntegrationIdentifier,
  eurosToCents,
  lineTotalCents,
  shouldMarkPaid,
  sumLineTotals,
  validateCheckoutPayload,
} from '../supabase/functions/_shared/stripe-commerce.mjs';
import {createCheckoutSessionHandler} from '../supabase/functions/stripe-create-checkout-session/handler.mjs';
import {createWebhookHandler} from '../supabase/functions/stripe-webhook/handler.mjs';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('euro prices convert to integer cents without trusting client amounts', () => {
  assert.equal(eurosToCents('52.99'), 5299);
  assert.equal(eurosToCents(26.9), 2690);
  assert.equal(lineTotalCents(5299, 2), 10598);
  assert.equal(sumLineTotals([{line_total_cents: 5299}, {line_total_cents: 2690}]), 7989);
  assert.throws(() => eurosToCents(0), /invalid_price/);
  assert.throws(() => lineTotalCents(5299, 0), /invalid_quantity/);
});

test('checkout payload validation accepts identities and rejects client prices', () => {
  const parsed = validateCheckoutPayload({
    locale: 'de',
    lines: [{sku: 'BUNDLE-AGL-EASY', quantity: 2}, {handle: 'aglaonema-white-joy-weiss-panaschierte-zimmerpflanze', quantity: 1}],
  });
  assert.equal(parsed.lines.length, 2);
  assert.equal(parsed.lines[0].sku, 'BUNDLE-AGL-EASY');
  assert.throws(() => validateCheckoutPayload({lines: [{sku: 'BUNDLE-AGL-EASY', quantity: 1, price: 1}]}), /client_price_rejected/);
  assert.throws(() => validateCheckoutPayload({lines: [{quantity: 1}]}), /missing_line_identity/);
  assert.throws(() => validateCheckoutPayload({price: 12, lines: [{sku: 'X', quantity: 1}]}), /client_price_rejected/);
  assert.throws(() => validateCheckoutPayload({lines: [{sku: 'X', quantity: 1.5}]}), /invalid_quantity/);
  assert.throws(() => validateCheckoutPayload({
    customer_user_id: '11111111-1111-4111-8111-111111111111',
    lines: [{sku: 'X', quantity: 1}],
  }), /customer_user_id_rejected/);
});

test('Stripe session params omit payment_method_types and keep tax off by default', () => {
  const params = buildCheckoutSessionParams({
    order: {id: '11111111-1111-4111-8111-111111111111', order_number: 'LS-1'},
    lines: [{
      quantity: 1,
      unit_amount_cents: 5299,
      product_title: 'Aglaonema Easy Living Set',
      variant_title: 'Default Title',
      variant_id: 'a1ac7cfd-efe9-47f3-b8dc-c313f5b3f995',
      sku: 'BUNDLE-AGL-EASY',
      handle: 'aglaonema-easy-living-set',
      image_url: 'https://cdn.example/plant.jpg',
    }],
    successUrl: 'https://leaferservice.com/checkout/success',
    cancelUrl: 'https://leaferservice.com/checkout/cancel',
    allowedCountries: ['DE', 'AT'],
    locale: 'de',
    automaticTax: automaticTaxEnabled(''),
    integrationIdentifier: buildIntegrationIdentifier('abcdefgh'),
  });
  assert.equal(params.mode, 'payment');
  assert.equal(params.currency, 'eur');
  assert.equal('payment_method_types' in params, false);
  assert.equal('automatic_tax' in params, false);
  assert.equal(params.integration_identifier, 'leafer_checkout_abcdefgh');
  assert.equal(params.line_items[0].price_data.unit_amount, 5299);
  assert.equal(params.line_items[0].price_data.tax_behavior, 'inclusive');
  assert.match(params.success_url, /session_id=\{CHECKOUT_SESSION_ID\}/);
  assert.equal(automaticTaxEnabled('true'), true);
});

test('paid fulfillment is gated on payment_status and webhook source contracts', () => {
  assert.equal(shouldMarkPaid('checkout.session.completed', 'paid'), true);
  assert.equal(shouldMarkPaid('checkout.session.completed', 'unpaid'), false);
  assert.equal(shouldMarkPaid('checkout.session.async_payment_succeeded', 'paid'), true);
  assert.equal(shouldMarkPaid('checkout.session.async_payment_succeeded', 'unpaid'), false);

  const createFn = read('supabase/functions/stripe-create-checkout-session/index.ts');
  const webhookFn = read('supabase/functions/stripe-webhook/index.ts');
  const shared = read('supabase/functions/_shared/stripe-commerce.mjs');
  assert.match(createFn, /new Stripe\(/);
  assert.match(createFn, /2026-12-16\.endive|STRIPE_API_VERSION/);
  assert.doesNotMatch(createFn, /payment_method_types/);
  assert.doesNotMatch(shared, /payment_method_types/);
  assert.match(webhookFn, /constructEventAsync/);
  assert.match(webhookFn, /STRIPE_WEBHOOK_SECRET/);
  assert.doesNotMatch(createFn, /sk_live_|sk_test_|rk_live_|rk_test_/);
});

test('checkout handler resolves catalog prices and never uses client amounts', async () => {
  const calls = [];
  const handler = createCheckoutSessionHandler({
    successUrl: 'https://leaferservice.com/checkout/success',
    cancelUrl: 'https://leaferservice.com/checkout/cancel',
    allowedCountries: 'DE,AT',
    automaticTaxFlag: '',
    integrationSuffix: () => 'leaferab',
    async resolveLines(lines) {
      calls.push(['resolve', lines]);
      return [{
        variant_id: 'a1ac7cfd-efe9-47f3-b8dc-c313f5b3f995',
        product_id: 'b1ac7cfd-efe9-47f3-b8dc-c313f5b3f995',
        sku: 'BUNDLE-AGL-EASY',
        handle: 'aglaonema-easy-living-set',
        product_title: 'Aglaonema Easy Living Set',
        variant_title: 'Default Title',
        image_url: null,
        quantity: 1,
        unit_amount_cents: 5299,
        line_total_cents: 5299,
        currency: 'EUR',
      }];
    },
    async createPendingOrder() {
      return {id: '11111111-1111-4111-8111-111111111111', order_number: 'LS-1', subtotal_cents: 5299, total_cents: 5299};
    },
    async createStripeSession(params) {
      calls.push(['stripe', params]);
      return {id: 'cs_test_123', url: 'https://checkout.stripe.com/c/pay/cs_test_123'};
    },
    async attachSession(orderId, sessionId) {
      calls.push(['attach', orderId, sessionId]);
    },
    async rateLimit() {
      return true;
    },
  });

  const response = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'content-type': 'application/json', origin: 'https://leaferservice.com'},
    body: JSON.stringify({lines: [{sku: 'BUNDLE-AGL-EASY', quantity: 1, price: 1}]}),
  }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'client_price_rejected');

  const foreign = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'content-type': 'application/json', origin: 'https://evil.vercel.app'},
    body: JSON.stringify({lines: [{sku: 'BUNDLE-AGL-EASY', quantity: 1}]}),
  }));
  assert.equal(foreign.status, 403);

  const ok = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'content-type': 'application/json', origin: 'https://leaferservice.com'},
    body: JSON.stringify({lines: [{sku: 'BUNDLE-AGL-EASY', quantity: 1}]}),
  }));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), {sessionId: 'cs_test_123', url: 'https://checkout.stripe.com/c/pay/cs_test_123'});
  const stripeCall = calls.find((entry) => entry[0] === 'stripe')[1];
  assert.equal(stripeCall.line_items[0].price_data.unit_amount, 5299);
  assert.equal('payment_method_types' in stripeCall, false);
});

test('webhook handler is idempotent and ignores unpaid async success', async () => {
  const events = new Map();
  const applied = [];
  const handler = createWebhookHandler({
    async constructEvent(rawBody, signature) {
      if (signature !== 'valid') throw new Error('bad_sig');
      return JSON.parse(rawBody);
    },
    async claimEvent(id) {
      if (events.get(id) === 'processed') return 'duplicate';
      events.set(id, 'processing');
      return 'claimed';
    },
    async applySessionEvent(input) {
      applied.push(input);
      return {id: 'order-1', payment_status: input.paymentStatus === 'paid' ? 'paid' : 'unpaid'};
    },
    async finishEvent(id, status) {
      events.set(id, status);
    },
  });

  const unpaid = {
    id: 'evt_1',
    type: 'checkout.session.async_payment_succeeded',
    data: {object: {id: 'cs_1', payment_status: 'unpaid', amount_total: 5299}},
  };
  const unpaidResponse = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'stripe-signature': 'valid'},
    body: JSON.stringify(unpaid),
  }));
  assert.equal(unpaidResponse.status, 200);
  assert.equal(applied.length, 0);

  const paid = {
    id: 'evt_2',
    type: 'checkout.session.completed',
    data: {object: {id: 'cs_1', payment_status: 'paid', amount_total: 5299, payment_intent: 'pi_1'}},
  };
  const first = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'stripe-signature': 'valid'},
    body: JSON.stringify(paid),
  }));
  const second = await handler(new Request('https://example.test', {
    method: 'POST',
    headers: {'stripe-signature': 'valid'},
    body: JSON.stringify(paid),
  }));
  assert.equal(first.status, 200);
  assert.equal((await second.json()).duplicate, true);
  assert.equal(applied.length, 1);
  assert.equal(applied[0].paymentStatus, 'paid');
});
