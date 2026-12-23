# Assistant and photo security

The live Shopify Liquid assistant calls the Supabase `storefront-assistant`
Edge Function directly. The Hydrogen storefront uses its own same-origin
`/api/assistant` JSON proxy. The logged-in Hydrogen photo portal uses a distinct
authenticated Edge Function. Deploying Hydrogen alone does not update the public
Shopify assistant.

- Model credentials are server-side (existing function secret or private vault);
  no service-role or OpenAI credential is sent to the browser. The portal
  verifies each user and forwards only the authenticated user token to the fixed
  Supabase destination. Provider calls and the proxies do not follow redirects.
- Request byte caps apply to actual streamed data, not just Content-Length.
  Assistant and photo replies are private and non-cacheable. The Headless proxy
  accepts bounded JSON objects, blocks foreign browser origins, and will not
  relay HTML or upstream response headers. These origin checks are not identity.
- Anonymous assistant request limits use the existing server-only database
  counter. Text, photo, voice starts and lookups have separate shared ceilings.
  Photo and voice starts also have hourly service limits. Counters fail closed
  on database errors. Photo attachments from the Shopify canvas are JPEG; they
  are decoded and re-encoded server-side without metadata before transmission.
- The anonymous assistant reads only published blog articles. Editor approval
  alone does not make an article publicly readable by the assistant.
- The Headless site allows its own microphone, not third-party microphone or
  live camera permission. The photo portal still uses a file picker. Site
  analytics referrers retain the origin, not the full path, cross-site.

## Release verification

Run the assistant runtime regression tests and the Hydrogen build smoke test.
The public Edge Function bundle includes the existing JPEG normalization
module from `plant-photo-analysis-v2/image.mjs`. Verify same-origin text,
published article lookup, photo, and user-initiated voice setup in an authorized
preview before releasing an Edge Function. Confirm the model key is configured
without displaying it. Verify the preview’s product/cart/checkout handoff and
exclude real purchases from tests. Recheck a normal Shopify Liquid request
after an Edge Function release; no open model session is required to verify
CORS, request validation, or the absence of public diagnostic output.

Do not treat hashed source identifiers as anonymous data. The existing database
routine discards old buckets. Voice quotas limit session setup, not the duration
of an already connected conversation. The Shopify Liquid chat's page-to-page
session storage and the provider's data-retention configuration are separate
reviews, not changed by this patch.
