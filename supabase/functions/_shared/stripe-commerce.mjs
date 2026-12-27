export const STRIPE_API_VERSION = '2026-12-16.endive';
export const CHECKOUT_CURRENCY = 'eur';
export const DEFAULT_ALLOWED_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR',
  'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO',
  'SE', 'SI', 'SK',
];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HANDLE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

export function eurosToCents(price) {
  const amount = typeof price === 'number' ? price : Number(price);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('invalid_price');
  }
  const cents = Math.round(amount * 100);
  if (!Number.isInteger(cents) || cents <= 0) {
    throw new Error('invalid_price');
  }
  return cents;
}

export function lineTotalCents(unitAmountCents, quantity) {
  if (!Number.isInteger(unitAmountCents) || unitAmountCents <= 0) {
    throw new Error('invalid_price');
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new Error('invalid_quantity');
  }
  return unitAmountCents * quantity;
}

export function sumLineTotals(lines) {
  return lines.reduce((sum, line) => sum + line.line_total_cents, 0);
}

export function randomIntegrationSuffix(length = 8) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
}

export function buildIntegrationIdentifier(suffix = randomIntegrationSuffix()) {
  if (!/^[a-z]{8}$/.test(suffix)) {
    throw new Error('invalid_integration_identifier');
  }
  return `leafer_checkout_${suffix}`;
}

export function parseAllowedCountries(value) {
  if (!value || !String(value).trim()) return [...DEFAULT_ALLOWED_COUNTRIES];
  const countries = String(value)
    .split(',')
    .map((entry) => entry.trim().toUpperCase())
    .filter(Boolean);
  if (!countries.length || countries.some((code) => !/^[A-Z]{2}$/.test(code))) {
    throw new Error('invalid_allowed_countries');
  }
  return [...new Set(countries)];
}

export function automaticTaxEnabled(flag) {
  return String(flag ?? '').trim().toLowerCase() === 'true';
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function validateCheckoutPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('invalid_payload');
  }
  if ('price' in input || 'amount' in input || 'unit_amount' in input || 'total' in input) {
    throw new Error('client_price_rejected');
  }
  const rawLines = input.lines ?? input.items ?? input.line_items;
  if (!Array.isArray(rawLines) || rawLines.length < 1) {
    throw new Error('invalid_lines');
  }
  if (rawLines.length > 50) {
    throw new Error('too_many_lines');
  }

  const lines = rawLines.map((line, index) => {
    if (!line || typeof line !== 'object' || Array.isArray(line)) {
      throw new Error('invalid_line');
    }
    if ('price' in line || 'amount' in line || 'unit_amount' in line || 'unit_amount_cents' in line) {
      throw new Error('client_price_rejected');
    }
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('invalid_quantity');
    }
    const variantId = cleanText(line.variant_id, 36);
    const sku = cleanText(line.sku, 64);
    const handle = cleanText(line.handle, 120).toLowerCase();
    const variantTitle = cleanText(line.variant_title ?? line.variantTitle, 160);
    if (variantId && !UUID_PATTERN.test(variantId)) {
      throw new Error('invalid_variant_id');
    }
    if (sku && !SKU_PATTERN.test(sku)) {
      throw new Error('invalid_sku');
    }
    if (handle && !HANDLE_PATTERN.test(handle)) {
      throw new Error('invalid_handle');
    }
    if (!variantId && !sku && !handle) {
      throw new Error('missing_line_identity');
    }
    return {
      index,
      variant_id: variantId || null,
      sku: sku || null,
      handle: handle || null,
      variant_title: variantTitle || null,
      quantity,
    };
  });

  const locale = input.locale === 'en' ? 'en' : 'de';
  if (input.customer_user_id) {
    throw new Error('customer_user_id_rejected');
  }

  return {
    lines,
    locale,
  };
}

export function isStripeCheckoutUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'checkout.stripe.com' || url.hostname.endsWith('.stripe.com'));
  } catch {
    return false;
  }
}

export function buildCheckoutSessionParams({
  order,
  lines,
  successUrl,
  cancelUrl,
  allowedCountries,
  locale,
  automaticTax,
  integrationIdentifier,
}) {
  if (!successUrl || !cancelUrl) {
    throw new Error('missing_checkout_urls');
  }
  const params = {
    mode: 'payment',
    currency: CHECKOUT_CURRENCY,
    locale: locale === 'en' ? 'en' : 'de',
    success_url: successUrl.includes('{CHECKOUT_SESSION_ID}')
      ? successUrl
      : `${successUrl}${successUrl.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl,
    client_reference_id: order.id,
    customer_creation: 'if_required',
    billing_address_collection: 'required',
    shipping_address_collection: {
      allowed_countries: allowedCountries,
    },
    phone_number_collection: {enabled: true},
    integration_identifier: integrationIdentifier,
    metadata: {
      order_id: order.id,
      order_number: order.order_number,
    },
    line_items: lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: CHECKOUT_CURRENCY,
        unit_amount: line.unit_amount_cents,
        tax_behavior: 'inclusive',
        product_data: {
          name: line.variant_title && line.variant_title !== 'Default Title'
            ? `${line.product_title} – ${line.variant_title}`
            : line.product_title,
          images: line.image_url ? [line.image_url] : undefined,
          metadata: {
            variant_id: line.variant_id,
            sku: line.sku || '',
            handle: line.handle,
          },
        },
      },
    })),
  };

  if (automaticTax) {
    params.automatic_tax = {enabled: true};
  }

  return params;
}

export function sessionPaymentIntentId(session) {
  const value = session?.payment_intent;
  if (!value) return null;
  return typeof value === 'string' ? value : value.id ?? null;
}

export function extractSessionCustomer(session) {
  const details = session?.customer_details ?? {};
  const shipping = session?.collected_information?.shipping_details
    ?? session?.shipping_details
    ?? null;
  return {
    email: details.email || session?.customer_email || null,
    name: details.name || shipping?.name || null,
    phone: details.phone || null,
    shipping_address: shipping?.address
      ? {...shipping.address, name: shipping.name || details.name || null}
      : null,
    billing_address: details.address ?? null,
  };
}

export function shouldMarkPaid(eventType, paymentStatus) {
  if (eventType === 'checkout.session.async_payment_succeeded') {
    return paymentStatus === 'paid';
  }
  if (eventType === 'checkout.session.completed') {
    return paymentStatus === 'paid';
  }
  return false;
}

export const HANDLED_WEBHOOK_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
]);
