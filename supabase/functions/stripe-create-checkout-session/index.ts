import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import Stripe from 'npm:stripe@23.4.0';
import {STRIPE_API_VERSION} from '../_shared/stripe-commerce.mjs';
import {createCheckoutSessionHandler} from './handler.mjs';

function serviceKey() {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    if (keys.default) return keys.default;
  } catch {
    /* Legacy deployments may only export SERVICE_ROLE_KEY. */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}

function stripeClient() {
  const secret = Deno.env.get('STRIPE_SECRET_KEY')?.trim() || '';
  if (!secret) throw new Error('stripe_unconfigured');
  return new Stripe(secret, {apiVersion: STRIPE_API_VERSION});
}

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const serviceRole = serviceKey();
const admin = supabaseUrl && serviceRole
  ? createClient(supabaseUrl, serviceRole, {auth: {persistSession: false, autoRefreshToken: false}})
  : null;

async function rpc(name: string, args: Record<string, unknown>) {
  if (!admin) throw new Error('service_unavailable');
  const {data, error} = await admin.rpc(name, args);
  if (error) throw new Error(error.message || 'rpc_failed');
  return data;
}

Deno.serve(createCheckoutSessionHandler({
  successUrl: Deno.env.get('CHECKOUT_SUCCESS_URL') || '',
  cancelUrl: Deno.env.get('CHECKOUT_CANCEL_URL') || '',
  allowedCountries: Deno.env.get('CHECKOUT_ALLOWED_COUNTRIES') || '',
  automaticTaxFlag: Deno.env.get('STRIPE_AUTOMATIC_TAX') || '',
  async resolveLines(lines: unknown) {
    return await rpc('stripe_checkout_resolve_lines', {p_lines: lines});
  },
  async rateLimit(req: Request) {
    const source = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '')
      .split(',', 1)[0].trim().slice(0, 64);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`leaf-stripe-checkout:${source}`));
    const fingerprint = [...new Uint8Array(digest)].slice(0, 12).map((value) => value.toString(16).padStart(2, '0')).join('');
    return await rpc('consume_storefront_assistant_rate_limit', {
      p_fingerprint: `stripe-checkout:${fingerprint}`,
      p_limit: 8,
      p_window_seconds: 600,
    }) === true;
  },
  async createPendingOrder({locale, items}: {
    locale: string;
    items: unknown;
  }) {
    return await rpc('stripe_checkout_create_pending_order', {
      p_order: {locale},
      p_items: items,
    });
  },
  async createStripeSession(params: Record<string, unknown>) {
    return await stripeClient().checkout.sessions.create(params as Stripe.Checkout.SessionCreateParams);
  },
  async attachSession(orderId: string, sessionId: string) {
    await rpc('stripe_checkout_attach_session', {p_order_id: orderId, p_session_id: sessionId});
  },
}));
