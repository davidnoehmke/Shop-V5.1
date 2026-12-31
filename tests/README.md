# Theme regression tests

This directory holds repository-root tests that CI calls by path. Other suites
live next to the code they protect so existing workflows keep working.

| Suite | Location | Invoked by |
| --- | --- | --- |
| DE/EN Liquid SEO regression | `tests/seo_liquid_regression.py` | `.github/workflows/ci.yml` (`Theme structure`) |
| Compact mobile typography | `tests/compact-mobile-theme.test.mjs` | `.github/workflows/compact-mobile-typography.yml` |
| Codex policy and delivery | `automation/codex/*.test.cjs` | `.github/workflows/ci.yml` (`Pipeline unit tests`) |
| Nature Explorer projection | `automation/nature-learning/*.test.mjs` | `.github/workflows/ci.yml` (`Pipeline unit tests`) |
| Catalog sync contract | `automation/catalog-sync/*.test.mjs` | `.github/workflows/catalog-sync-contract.yml` |
| Database permissions | `automation/db-permissions/*.test.mjs` | `.github/workflows/db-permissions.yml` |
| Headless unit tests | `headless/tests/*.test.mjs` | `.github/workflows/headless-pilot.yml` |
| Grow calendar | `apps/grow-calendar/tests/` and `native/` | `.github/workflows/grow-calendar.yml` |

Do not move these files without updating the workflows that reference them.
Workflow edits require explicit owner approval.
