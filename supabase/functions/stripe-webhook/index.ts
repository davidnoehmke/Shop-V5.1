import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import Stripe from 'npm:stripe@23.4.0';
import {STRIPE_API_VERSION} from '../_shared/stripe-commerce.mjs';
import {createWebhookHandler} from './handler.mjs';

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
const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') || '';
const admin = supabaseUrl && serviceRole
  ? createClient(supabaseUrl, serviceRole, {auth: {persistSession: false, autoRefreshToken: false}})
  : null;
const cryptoProvider = Stripe.createSubtleCryptoProvider();

async function rpc(name: string, args: Record<string, unknown>) {
  if (!admin) throw new Error('service_unavailable');
  const {data, error} = await admin.rpc(name, args);
  if (error) throw new Error(error.message || 'rpc_failed');
  return data;
}

Deno.serve(createWebhookHandler({
  async constructEvent(rawBody: string, signature: string) {
    if (!webhookSecret) throw new Error('webhook_unconfigured');
    return await stripeClient().webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider,
    );
  },
  async claimEvent(eventId: string, eventType: string, payload: Record<string, unknown>) {
    return await rpc('stripe_checkout_claim_webhook_event', {
      p_event_id: eventId,
      p_event_type: eventType,
      p_payload: payload,
    });
  },
  async applySessionEvent(input: {
    sessionId: string;
    eventType: string;
    paymentStatus: string | null;
    paymentIntentId: string | null;
    customerEmail: string | null;
    customerName: string | null;
    customerPhone: string | null;
    shippingAddress: unknown;
    billingAddress: unknown;
    amountTotal: number | null;
  }) {
    return await rpc('stripe_checkout_apply_session_event', {
      p_session_id: input.sessionId,
      p_event_type: input.eventType,
      p_payment_status: input.paymentStatus,
      p_payment_intent_id: input.paymentIntentId,
      p_customer_email: input.customerEmail,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_shipping_address: input.shippingAddress,
      p_billing_address: input.billingAddress,
      p_amount_total: input.amountTotal,
    });
  },
  async finishEvent(eventId: string, status: string, error?: string) {
    await rpc('stripe_checkout_finish_webhook_event', {
      p_event_id: eventId,
      p_status: status,
      p_error: error ?? null,
    });
  },
}));
