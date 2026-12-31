# Nature Explorer publication workflow

The native Shopify page `/pages/nature-explorer` serves the learning atlas. Supabase is the editable source of truth. No private database key, learner account or direct database write is present in the browser.

## Content and learning model

The first release contains 50 identified plant species, 12 lessons, 5 qualitative scenarios with 16 explained states, 4 pathways, 30 glossary entries and 166 source records. Text is available in German and English. Every plant and lesson has four learning depths: discover, understand, deepen and research. All depths remain freely accessible.

Scenarios explain AMOC/Gulf Stream circulation, a hypothetical world without people, ice and coasts, forest water cycles, and soil cover/soil life. Their diagrams are schematic explanations, not numerical simulations or measured maps. Timeline labels distinguish observations, model projections and hypotheses. The automatic sequence changes explanation steps every 12 seconds; this is reading pace, not scientific time.

Cartographic zones are illustrative centres. Focusing a scenario without a matching named example region clears the previous region's soil explanation. The globe supports bounded zoom, buttons, keyboard controls and two-pointer pinch. No wheel handler takes over normal page scrolling.

Source entries identify their publisher, public URL, retrieval date and scope. Several records can refer to the same publication for different contexts; record counts do not imply that all publications are distinct. Nine existing ingredient product routes are linked in relevant lessons and selected plant profiles. Product links are optional context for container culture, not inferred universal species recipes.

## Author and publish in Supabase

Schema and permissions are versioned in `supabase/migrations/20261202220526_nature_learning_publications.sql`.

1. Create a new `nature_learning_releases` row in `draft` status. Set `metadata.levels` and `metadata.biomes` according to `contract.md`.
2. Add source payloads to `nature_learning_sources` and plant, lesson, scenario, pathway and glossary payloads to `nature_learning_items`. Use stable IDs and an explicit `sort_order`.
3. Export the draft pack and run `node automation/nature-learning/validate.mjs /path/to/draft.json --draft`. Review scientific statements, source scope, translations, images/licences if any, and actual product destinations. A URL validator cannot establish source quality.
4. Publish using `select public.publish_nature_learning_release('your-release-id');` from the authorized backend. The database requires at least 50 distinct identified species, all four bilingual sourced learning levels, resolved source references and at least two explicit qualitative scenarios. The fuller application validator additionally checks cross-links, quizzes, animation states, narration, timeline labels and coordinates.
5. Export the one published row from the public view:

```sql
select release_id, schema_version, published_at, content_sha256, snapshot
from public.nature_learning_public_releases
where release_id = 'your-release-id';
```

Save the returned row as a JSON object. The stored SHA-256 is calculated over PostgreSQL's JSONB text representation; it is not the same as hashing the minified theme asset. The publication manifest preserves this source attestation and records separate hashes for every generated file.

Published snapshots and their underlying content rows are immutable. Subsequent content changes require a new draft and publication. A release can be retired without deleting its history. Anonymous users can read only published releases; they cannot author or publish content. Existing ecosystem regions/hotspots are separate and are not bulk-published by this feature.

## Generate, review and deploy

```sh
node automation/nature-learning/project.mjs --input /path/to/published-row.json --write
node automation/nature-learning/project.mjs --check
node --test automation/nature-learning/*.test.mjs
```

The generator emits the JSON asset, German and English server-rendered reading editions, their structured learning data, and `publication.json`. The reading editions stay lean: scenario, lesson and featured-plant summaries plus `LearningResource` JSON-LD, with stable fragment IDs. Full scenario bodies load on demand from Supabase. Do not edit these generated files to change scientific content.

Review the change in a PR, test the actual native Shopify preview at desktop/mobile sizes, and merge only after the required checks pass. The live theme is connected to this repository's `main` branch. Publishing an unrelated theme snapshot is not the deployment path. Verify the public German and English pages and asset after the native sync.

`LearningResource` structured data describes visible free learning content, includes 67 linked resources in the initial release, and identifies the plant subjects as `Taxon`. The same text is readable without JavaScript. Structured data does not promise search rankings or rich-result eligibility.

## Accessibility, narration and learner state

The interactive view enhances a lean open reading edition. The storefront first reads a lightweight published index from Supabase (`nature_learning_index`) and then fetches one scenario bundle (`nature_learning_scenario_detail`) when a scenario is opened. Fetched scenarios stay in an in-memory `Map`. If Supabase is unavailable, the existing static JSON asset remains the fallback. Failed data loads leave the reading edition available and provide a retry control. Stable plant/lesson/scenario fragments open the corresponding interactive view after a successful load. Text is built with safe DOM APIs; generated HTML and JSON-LD escape executable delimiters.

Playback is user initiated, can be paused or stepped, and respects reduced-motion preferences. Narration uses browser Web Speech voices, with voice/rate selection and pause/resume/stop. Voices and whether they use an online service depend on the device. Text remains available if voices are absent. Starting narration pauses scenario progression; changing view, choosing a new explanation or leaving the page stops the reader. A shared event prevents overlapping globe and learning-area narration.

Progress is session-only unless a learner explicitly opts into storage on their own device. It can be reset. There is no progress upload, account, certification, paid gate, external learning telemetry or microphone access in this feature. Presentation and print views are available from the active learning section.
