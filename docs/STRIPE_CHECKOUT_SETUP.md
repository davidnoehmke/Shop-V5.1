# Stripe Checkout setup

Shopify remains the live checkout on `leaferservice.com`. This runbook prepares the optional Stripe adapter. Do not switch `COMMERCE_ADAPTER` until sandbox verification is complete.

Supabase project: `LEAFerservice-SSOT` (`vbqimcwaxcydegqlkkgw`).

## Secrets

Set these as Supabase Edge Function secrets. Never commit values.

| Secret | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Restricted Stripe key used only by Edge Functions |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for `stripe-webhook` |
| `CHECKOUT_SUCCESS_URL` | Example: `https://leaferservice.com/checkout/success` |
| `CHECKOUT_CANCEL_URL` | Example: `https://leaferservice.com/checkout/cancel` |

Optional:

| Secret | Purpose |
| --- | --- |
| `CHECKOUT_ALLOWED_COUNTRIES` | Comma-separated ISO codes. Default: EU shop destinations |
| `STRIPE_AUTOMATIC_TAX` | Leave unset/false. German catalog prices are gross. Enable only after tax registration is configured |

Hydrogen / Vercel, server-side only:

| Variable | Purpose |
| --- | --- |
| `COMMERCE_ADAPTER` | `shopify` (default) or `stripe` |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Used to invoke the checkout function; never a service-role key |

## Restricted key permissions

Create a sandbox restricted key first. Grant only:

- Checkout Sessions: Write
- Payment Intents: Read
- Webhook Endpoints: none on the runtime key

Do not grant payouts, refunds, customers write, or full secret-key access.

## Webhook

Endpoint:

`https://vbqimcwaxcydegqlkkgw.supabase.co/functions/v1/stripe-webhook`

Subscribe to:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `checkout.session.expired`

Order payment and fulfillment state change only after a verified webhook. The success URL never marks an order paid.

## Deploy sequence

1. Merge the GitHub migration, then apply `supabase/migrations/20261224193000_stripe_checkout_commerce.sql` to `LEAFerservice-SSOT`.
2. Deploy `stripe-create-checkout-session` and `stripe-webhook` with `verify_jwt = false`.
3. Set the secrets above.
4. Keep the headless storefront on `COMMERCE_ADAPTER=shopify` until the checks below pass.

## Sandbox-first verification

1. Use Stripe test mode and a test restricted key.
2. Create a Checkout Session with a known active SKU from `core.product_variants`. Confirm the charged amount matches `round(price * 100)` and ignores any client price.
3. Complete a card payment with `4242…`. Confirm `core.orders.payment_status` becomes `paid` only after the webhook, not after the browser redirect.
4. Repeat with a delayed method if enabled, and confirm `checkout.session.completed` with `payment_status=unpaid` does not fulfill.
5. Replay the same webhook event id and confirm the second delivery is ignored.
6. Cancel from Checkout and confirm the order stays unpaid.
7. Confirm the Shopify Liquid cart and checkout on `leaferservice.com` still hand off to Shopify.

## Tax and shipping notes

- Catalog prices stay gross EUR amounts from Supabase.
- Checkout line items use `tax_behavior: inclusive`, so a later automatic-tax enablement cannot add tax on top of those gross prices.
- `automatic_tax` stays off unless `STRIPE_AUTOMATIC_TAX=true`.
- Checkout collects a shipping address for the configured countries. Approved customer shipping rates are still owned by the existing shop shipping setup; do not invent Stripe shipping amounts in this adapter.
