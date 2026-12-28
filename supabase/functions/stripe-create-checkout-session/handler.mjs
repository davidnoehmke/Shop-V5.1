import {
  automaticTaxEnabled,
  buildCheckoutSessionParams,
  buildIntegrationIdentifier,
  isStripeCheckoutUrl,
  parseAllowedCountries,
  validateCheckoutPayload,
} from '../_shared/stripe-commerce.mjs';

const ALLOWED_ORIGINS = new Set([
  'https://leaferservice.com',
  'https://www.leaferservice.com',
]);

function corsHeaders(origin) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-leaf-checkout-secret',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    vary: 'Origin',
  };
  if (originAllowed(origin) && origin) {
    headers['access-control-allow-origin'] = origin;
  }
  return headers;
}

function json(origin, status, body) {
  return new Response(JSON.stringify(body), {status, headers: corsHeaders(origin)});
}

function originAllowed(origin) {
  if (origin === '' || ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:'
      && url.hostname.endsWith('.vercel.app')
      && url.hostname.includes('leaferservice');
  } catch {
    return false;
  }
}

async function readJson(req) {
  const contentType = req.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new Error('invalid_content_type');
  const text = await req.text();
  if (text.length > 16_384) throw new Error('payload_too_large');
  return JSON.parse(text);
}

export function createCheckoutSessionHandler(deps) {
  return async function handleCheckoutSession(req) {
    const origin = req.headers.get('origin') ?? '';
    if (req.method === 'OPTIONS') {
      return new Response(null, {status: 204, headers: corsHeaders(origin)});
    }
    if (req.method !== 'POST') return json(origin, 405, {error: 'method_not_allowed'});
    if (!originAllowed(origin)) return json(origin, 403, {error: 'origin_not_allowed'});

    try {
      if (typeof deps.rateLimit === 'function') {
        const allowed = await deps.rateLimit(req);
        if (!allowed) return json(origin, 429, {error: 'rate_limited'});
      }
      const payload = validateCheckoutPayload(await readJson(req));
      const resolved = await deps.resolveLines(payload.lines);
      if (!Array.isArray(resolved) || resolved.length !== payload.lines.length) {
        throw new Error('variant_not_found');
      }

      const order = await deps.createPendingOrder({
        locale: payload.locale,
        items: resolved,
      });

      const session = await deps.createStripeSession(
        buildCheckoutSessionParams({
          order,
          lines: resolved,
          successUrl: deps.successUrl,
          cancelUrl: deps.cancelUrl,
          allowedCountries: parseAllowedCountries(deps.allowedCountries),
          locale: payload.locale,
          automaticTax: automaticTaxEnabled(deps.automaticTaxFlag),
          integrationIdentifier: buildIntegrationIdentifier(deps.integrationSuffix?.()),
        }),
      );

      if (!session?.id || !isStripeCheckoutUrl(session.url)) throw new Error('stripe_session_incomplete');
      await deps.attachSession(order.id, session.id);
      return json(origin, 200, {sessionId: session.id, url: session.url});
    } catch (error) {
      const message = error instanceof Error ? error.message : 'checkout_failed';
      const clientErrors = new Set([
        'invalid_content_type', 'payload_too_large', 'invalid_payload', 'client_price_rejected',
        'invalid_lines', 'too_many_lines', 'invalid_line', 'invalid_quantity', 'invalid_variant_id',
        'invalid_sku', 'invalid_handle', 'missing_line_identity', 'invalid_customer_user_id',
        'variant_not_found', 'invalid_price', 'insufficient_inventory', 'unsupported_currency',
        'customer_user_id_rejected',
      ]);
      const status = clientErrors.has(message) ? 400 : 503;
      return json(origin, status, {error: clientErrors.has(message) ? message : 'temporarily_unavailable'});
    }
  };
}
