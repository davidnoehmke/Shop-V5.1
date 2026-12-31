import {cartLinesToCheckoutItems, type CheckoutLineInput} from './adapter';

type CheckoutEnv = {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
};

export async function createStripeCheckoutSession({
  env,
  lines,
  locale,
}: {
  env: CheckoutEnv;
  lines: CheckoutLineInput[];
  locale: 'de' | 'en';
}) {
  const base = env.SUPABASE_URL?.replace(/\/$/, '');
  const key = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!base || !key) {
    throw new Error('stripe_checkout_unconfigured');
  }
  if (!lines.length) {
    throw new Error('empty_cart');
  }

  const response = await fetch(`${base}/functions/v1/stripe-create-checkout-session`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: key,
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({lines, locale}),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    sessionId?: string;
    url?: string;
    error?: string;
  };
  if (!response.ok || !payload.url || !payload.sessionId) {
    throw new Error(payload.error || 'stripe_checkout_failed');
  }
  const checkoutUrl = new URL(payload.url);
  if (checkoutUrl.protocol !== 'https:' || (checkoutUrl.hostname !== 'checkout.stripe.com' && !checkoutUrl.hostname.endsWith('.stripe.com'))) {
    throw new Error('stripe_checkout_failed');
  }
  return {sessionId: payload.sessionId, url: checkoutUrl.toString()};
}

export function checkoutItemsFromCart(cart: unknown) {
  return cartLinesToCheckoutItems(cart as Parameters<typeof cartLinesToCheckoutItems>[0]);
}
