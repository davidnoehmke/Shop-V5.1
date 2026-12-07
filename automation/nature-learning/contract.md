# Nature Explorer learning publication contract

Supabase is the editable source of truth. Theme JSON and Liquid summaries are generated publication projections. Do not edit a generated projection to change scientific content.

## Pack

`schema_version: 1`, `release_id`, `published_at`, `levels`, `biomes`, `sources`, `plants`, `lessons`, `scenarios`, `pathways`, `glossary`.

All learner-facing text uses `{ "de": "…", "en": "…" }`. Source titles, scientific names, family names and URLs remain in their original form. IDs are stable lowercase ASCII slugs.

Levels, in order: `discover` (Entdecken / Discover), `understand` (Verstehen / Understand), `deepen` (Vertiefen / Go deeper), `research` (Forschen / Investigate). Each level entry has `id`, localized `title`, localized `text`, and nonempty `source_ids`. These are learning depths, not qualifications or age ratings.

Biomes: `tropical-forest`, `seasonal-tropics`, `subtropical`, `drylands`, `temperate-forest`, `boreal-forest`, `wetlands`, `mediterranean`, `coastal-marine`, `grassland`. A category is a teaching association, not an exhaustive species distribution.

## Sources

`{ id, label, publisher, url, kind, accessed, note }`

`kind`: `botanical-reference`, `research`, `institutional-guide`, `assessment`, or `dataset`. `accessed` is an ISO date. `note` is localized and explains scope or a limitation. URLs must have been checked. Use original paraphrases and primary institutional or research sources; do not copy source prose or infer image licences.

## Plant

`{ id, scientific_name, common_name, family, biome, native_range, summary, adaptations, levels, observation, misconception, quiz, source_ids }`

`common_name`, `native_range`, `summary`, `observation`, and `misconception` are localized. `adaptations` is an array of localized short statements. `levels` contains exactly the four level entries, each with a substantive species-specific explanation. Aim for 180–280 original words per language over the whole profile; observation and research prompts can deepen learning without unsupported biological claims. Do not prescribe numerical care ranges without a suitable source. Native distribution and botanical name must be supported. `misconception` states a useful correction without exaggeration. The four levels progress from recognition, through mechanism and ecosystem interaction, to a feasible research question and its limits.

## Quiz

`{ question, options, correct_index, explanation }`. Question, each of three options, and explanation are localized. The index is zero-based. The explanation teaches why an answer fits the evidence. No certification claims.

## Lesson

`{ id, title, summary, estimated_minutes, levels, plant_ids, prerequisite_ids, quiz, source_ids }`. Titles and summaries are localized. Minutes are an editorial reading estimate. Learning levels have the same structure as plants. Cross-references must resolve.

## Scenario

`{ id, title, summary, model_kind, assumptions, limits, variants, source_ids }`

`model_kind` is `qualitative-teaching-scenario`. Assumptions and limits are arrays of localized statements. A variant is `{ id, label, timeline_label, description, evidence_kind, changes, plant_ids, question }`; evidence kind is `observation`, `model-projection`, or `hypothesis`. Every variant requires a nonempty `timeline_label` in both German and English to identify its illustrative time window or explanatory state. Each change is `{ label, text, evidence, source_ids }`, with localized label, text and evidence. The UI presents discrete explanatory states, never computed climate predictions. A hypothetical state must not acquire an implied probability or a predicted date.

Each variant also has localized `narration` for optional, user-started speech and an illustrative `zone: {label, lat, lon, zoom}`. Coordinates are map centres, not measurement sites; zoom is bounded to 1–3. `scenario.visual` and `variant.visual_state` select schematic animation states. These diagrams explain mechanisms and must never be labelled as measured or numerically simulated fields. Playback needs pause/step controls and reduced-motion support.

Plants, lessons and scenarios may include `related_ingredients: [{label, path}]`, where the localized label identifies a learning connection and `path` is an actually verified relative `/products/…` URL. These links explain materials and do not claim a universal recipe for the displayed species or natural ecosystem.

## Pathway and glossary

Pathway: `{ id, title, summary, lesson_ids, plant_ids, scenario_ids }`.

Glossary entry: `{ id, term, definition, source_ids }` with localized term and definition.

## Publication invariants

- At least 50 distinct identified plant species, four complete bilingual learning levels per plant.
- Every claim-bearing item and level resolves to sources in the pack.
- All lesson, pathway, scenario and plant references resolve; learning prerequisites are acyclic.
- Publication is an explicit versioned snapshot. Database drafts never enter theme projections.
- Public readers may read published material but cannot change content or publication state.
- Learners can access all material without a login. Optional progress stays on the learner's device and can be reset.
- No paid dependencies, learner tracking, private keys, copied external images or invented simulation outputs.

## Plant geography overlay (separate presentation registry)

`public.nature_learning_plant_geography` stores an editorial overlay for a particular immutable publication. It is not exposed to anonymous or authenticated users. Export its `payload` as `automation/nature-learning/geography-registry.json` and regenerate using `node automation/nature-learning/geography.mjs --write`; `--check` and the unit tests reject stale releases, invalid coordinates and incomplete/duplicate assignments. The generated public asset contains profile summaries from the existing publication, not additional botanical assertions.

Each region has a localized label, a continent grouping, a representative latitude/longitude, an illustrative globe zoom, and stable plant IDs. Coordinates are deliberately approximate regional teaching anchors; they do not represent verified occurrence records, complete native ranges, abundance, or Google-derived data. Broad or disputed ranges use one representative region and retain the original caveat-rich profile. The profile's sources and complete native range remain authoritative. The native globe functions with Google disabled.

### Optional Google 3D setup
The section settings expose a disabled-by-default Google 3D toggle and a browser-only API key. Configure a Google Cloud project, enable Maps JavaScript API and billing, restrict the key to HTTP referrers `https://leaferservice.com/*` and any separately authorized exact preview hosts and restrict APIs to Maps JavaScript API. Set conservative quotas/alerts (a budget alert is not a hard cap). Never paste a server key into theme settings or Git. Before enabling, review EEA terms, local privacy/consent requirements, and coverage; adapt consent integration if needed. No Google script or tile is requested until an enabled feature is explicitly opened. The map shows a broad satellite view of the selected teaching region, not species-level occurrence data or a historical simulation. Browser/device and real credential tests are required before enabling. Earth Engine, Elevation and GBIF are not part of this first implementation.
