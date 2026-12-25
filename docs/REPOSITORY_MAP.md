# Repository map

The repository root is the live Shopify theme. Adjacent directories hold the
headless pilot, Supabase SSOT implementation, automation, and standalone apps.
Do not relocate these trees: Shopify sync, CI, Vercel, and ChatGPT/Codex
pipelines address them by path.

```text
Shop-V5.1/
├── assets/ blocks/ config/ layout/ locales/ sections/ snippets/ templates/
│     Live Shopify Online Store 2.0 theme
├── headless/          Hydrogen/Vercel pilot; excluded from Shopify theme delivery
├── supabase/          SSOT migrations, config, and Edge Functions
├── automation/        Contracts, projectors, validators, CI helpers
├── apps/grow-calendar Native calendar source projected into the theme
├── tests/             Theme regression tests referenced by CI
├── docs/              Architecture, control plane, audits, research
└── .github/workflows/ CI, staging delivery, and live verification
```

## Live Shopify theme

Required theme directories stay at the repository root:

- `assets/`
- `blocks/`
- `config/`
- `layout/`
- `locales/`
- `sections/`
- `snippets/`
- `templates/`

`layout/theme.liquid` is required. `config/settings_data.json` is live merchant
state and is protected. `.shopifyignore` keeps documentation, automation,
headless sources, apps, tests, and Supabase files out of CLI theme uploads.

Root design contract for this theme: `DESIGN.md`.

## Headless pilot

`headless/` is a separate Hydrogen application. It has its own `package.json`,
tests, Vercel config, and `headless/AGENTS.md`. Changing headless code does not
publish the live Shopify theme. The live storefront remains the root theme until
an explicit owner cutover.

## Supabase SSOT

| Path | Role |
| --- | --- |
| `supabase/migrations/` | Versioned schema and policy changes; filenames must match `YYYYMMDDHHMMSS_name.sql` |
| `supabase/functions/` | Edge Functions for assistant, advisor, plant photo, configurator, and catalog helpers |
| `supabase/config.toml` | Local/function configuration |

Supabase is the editable source of truth for product, content, SEO, configurator,
and Nature Explorer learning data. Shopify stores projections and commerce state.

## Automation

| Path | Role |
| --- | --- |
| `automation/content-agent/` | Content-agent contract, prompts, and review SQL |
| `automation/codex/` | Codex/CI policy, delivery helpers, and unit tests |
| `automation/nature-learning/` | Nature Explorer validation and Shopify projectors |
| `automation/catalog-sync/` | Catalog edit-surface and publication-gate contracts |
| `automation/db-permissions/` | Database permission regression tests |
| `automation/encrypted-db-backup.sh` | Encrypted backup helper; not a runtime scheduler |

## Nature Explorer files

Editable source: Supabase publications and care-profile exports.

Projectors:

- `automation/nature-learning/project.mjs`
- `automation/nature-learning/project-cultivars.mjs`

Generated projections, do not hand-edit:

- `assets/leaf-nature-learning-data.json`
- `snippets/leaf-nature-learning-overview.liquid`
- `snippets/leaf-nature-learning-overview-{de,en}.liquid`
- `snippets/leaf-nature-learning-plants-{de,en}-*.liquid`
- `snippets/leaf-nature-learning-scenarios-{de,en}-*.liquid`
- `snippets/leaf-nature-learning-schema-{de,en}.liquid`
- `snippets/leaf-nature-cultivars.liquid`
- `automation/nature-learning/publication.json`

Hand-written runtime and presentation files:

- `snippets/leaf-nature-learning.liquid`
- `assets/leaf-nature-learning.js`
- `assets/leaf-nature-learning.css`
- `assets/leaf-nature-cultivars.css`
- `snippets/leaf-nature-tour-link.liquid`

The current generated file list and hashes live in
`automation/nature-learning/publication.json`. After a publication change,
regenerate and run `node automation/nature-learning/project.mjs --check`.

## Tests and CI entry points

Keep these paths stable; workflows call them directly.

| Check | Command or path |
| --- | --- |
| LEAF CI pipeline tests | `node --test automation/codex/*.test.cjs automation/nature-learning/*.test.mjs` |
| Theme SEO regression | `python3 tests/seo_liquid_regression.py --root .` |
| Compact mobile typography | `node --test tests/compact-mobile-theme.test.mjs` |
| Catalog sync contract | `node --test automation/catalog-sync/*.test.mjs` |
| Database permissions | `npm test --prefix automation/db-permissions` |
| Headless unit tests | `npm test` in `headless/` |
| Grow calendar | `apps/grow-calendar/` workflows and native theme files |

Primary workflow: `.github/workflows/ci.yml`. Live verification after `main`:
`.github/workflows/live-storefront-verify.yml`.

## Intentionally unchanged layout

This map documents the current layout. It does not authorize moving theme files
into a `theme/` subdirectory, merging `headless/` into the live theme, or
renaming `automation/`, `supabase/`, or `tests/`. Those paths are part of the
live Shopify, CI, and agent contracts.
