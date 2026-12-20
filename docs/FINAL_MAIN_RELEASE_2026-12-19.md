# LEAFerservice — Final Main release candidate (2026-12-19)

## Baseline and integration strategy

Current main inspected at f5a08abfcbe9c1b3456a43843baaa2e67a28b513. Build on that revision rather than replacing it with older branch trees. Preserve existing catalog, article, Room Studio, Nature Explorer, plant-photo, configurator and checkout implementation. No production data changes or domain edits are made by this branch.

| PR | Disposition in this candidate |
|---|---|
| #344 | Entire LED-first headless homepage, real photos, SEO, tests retained. |
| #342 | Entire conversation persistence, realtime transport, path validation and tests included; same regression-test blob as #344. |
| #334 | Clean three-way merge of Nature Explorer route, globe play action and CI path trigger. Existing photo contract/API already identical on main. Added contract-boundary test. Preserve new homepages from #344 instead of replacing with old route implementations; #342 supersedes old assistant file. |
| #227 | Add bilingual GELI brand routes with existing brand styling; do not overwrite newer Blumat routes. Keep noindex and existing storefront visibility. |
| #331 | Pending: older Shopify comparison implementation conflicts with current architecture; Supabase endpoint and headless comparison adapter must be reconciled, approved, smoke-tested before activation. |
| #330 | Pending review: old homepage and assistant overlap newer versions; backend interruption, Liquid voice and contract parity must be separately reconciled and physically tested. |
| #343 | Explicit release gate: manufacturer approval evidence/seed, Vue integration and compliance audit outstanding; do not activate unverified approvals, keep SUN MODE PRO blocked. |
| #284 / #283 | Legacy Liquid conversion alternatives (overlap); assess unique functionality against current Hydrogen cart/consent before porting. No duplicate tracking. |
| #267 / #210 | Alternative Liquid preview layouts, not final homepage. Do not mix competing index templates; retain design sources for review. |
| #249 / #242 / #239 / #229 | Older headless release/layout/room planning branches; many changes already present or superseded. Preserve current Room Studio, commerce, imagery and newer homepage. File divergence requires targeted review, not wholesale merges. |
| #191 | Blocked bundle-only pilot: actual server-side checkout enforcement and commercial data need verification. No migration or product state activation. |
| #190 | Older Liquid UX proposal; retain current headless UX and review any unique fixes separately. |
| #96 | Older Social Greens layout; existing current template differs, reconcile content rather than overwrite blindly. |

## Production gates

- Full LEAF CI, headless codegen/typecheck/lint/tests/build and Vercel checks on the exact candidate SHA; no check bypass.
- Preview: DE/EN homepage, three LED cards, local photographs, SEO metadata, catalog, Room Studio, configurator, Nature Explorer region/station/plant search, assistant text and physical microphone/realtime navigation, mobile and keyboard access.
- Verify supplier approval gate separately (do not change manufacturer publication state); verify missing data paths and sources.
- Checkout: current Shopify Storefront cart returns checkout on apex leaferservice.com. Configure checkout.leaferservice.com as Shopify Online Store primary checkout domain; verify new cart checkout URL and actual checkout handoff before DNS cutover. No test payment.
- Confirm successful main production build, active Vercel production alias and exact SHA. Switch only apex/www web DNS after release readiness, preserve mail DKIM/MX/TXT and checkout/account CNAME. Remove conflicting Shopify apex AAAA only in coordinated cutover; keep rollback records.
- GitHub main is source for production storefront. Shopify commerce remains in service until a separate verified replacement. No deletion of older branches, PRs or rollback deployments until evidence exists.

This is an integration candidate, not confirmation of full feature parity or production deployment.

- Reconciled upstream main `098e1aac`: preserve the newly enabled Shopify home-guides section and its exact position in the Liquid regression test.
