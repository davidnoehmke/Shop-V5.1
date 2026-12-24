import {
  extractSessionCustomer,
  HANDLED_WEBHOOK_EVENTS,
  sessionPaymentIntentId,
  shouldMarkPaid,
} from '../_shared/stripe-commerce.mjs';

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export function createWebhookHandler(deps) {
  return async function handleWebhook(req) {
    if (req.method !== 'POST') return json(405, {error: 'method_not_allowed'});

    const signature = req.headers.get('stripe-signature') || req.headers.get('Stripe-Signature');
    if (!signature) return json(400, {error: 'missing_signature'});

    const rawBody = await req.text();
    let event;
    try {
      event = await deps.constructEvent(rawBody, signature);
    } catch {
      return json(400, {error: 'invalid_signature'});
    }

    if (!HANDLED_WEBHOOK_EVENTS.has(event.type)) {
      return json(200, {received: true, ignored: true});
    }

    const claim = await deps.claimEvent(event.id, event.type, {
      id: event.id,
      type: event.type,
    });
    if (claim === 'duplicate') {
      return json(200, {received: true, duplicate: true});
    }

    try {
      const session = event.data?.object ?? {};
      const paymentStatus = session.payment_status ?? null;
      if (event.type === 'checkout.session.async_payment_succeeded' && !shouldMarkPaid(event.type, paymentStatus)) {
        await deps.finishEvent(event.id, 'processed');
        return json(200, {received: true, ignored: 'payment_not_paid'});
      }

      const customer = extractSessionCustomer(session);
      const result = await deps.applySessionEvent({
        sessionId: session.id,
        eventType: event.type,
        paymentStatus,
        paymentIntentId: sessionPaymentIntentId(session),
        customerEmail: customer.email,
        customerName: customer.name,
        customerPhone: customer.phone,
        shippingAddress: customer.shipping_address,
        billingAddress: customer.billing_address,
        amountTotal: Number.isInteger(session.amount_total) ? session.amount_total : null,
      });
      await deps.finishEvent(event.id, 'processed');
      return json(200, {received: true, order: result});
    } catch (error) {
      const message = error instanceof Error ? error.message : 'webhook_failed';
      await deps.finishEvent(event.id, 'failed', message);
      return json(500, {error: 'webhook_processing_failed'});
    }
  };
}
