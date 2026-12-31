# Documentation index

Start here when you need the current LEAFerservice architecture, release path, or
Nature Explorer publication rules. Binding production rules stay in the
control-plane documents listed first.

## Control plane

| Document | Purpose |
| --- | --- |
| [SOURCE_OF_TRUTH.md](SOURCE_OF_TRUTH.md) | Production authorities: ChatGPT, Supabase, GitHub, Shopify |
| [CHATGPT-CONTROL-PLANE.md](CHATGPT-CONTROL-PLANE.md) | Trust boundaries, write path, and agent permissions |
| [CHATGPT_CODEX_PIPELINE.md](CHATGPT_CODEX_PIPELINE.md) | `[LEAF CODE]` issue pipeline, branch protection, and delivery gates |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Development architecture and decoupling rules |
| [CONTEXT7_LLM.md](CONTEXT7_LLM.md) | Read-only LLM developer documentation with Context7 |
| [REPOSITORY_MAP.md](REPOSITORY_MAP.md) | Directory ownership, generated files, and test locations |
| [AUTOMATION_RUNTIME.md](AUTOMATION_RUNTIME.md) | Required Actions secrets, variables, and capability boundaries |
| [STOREFRONT_PORTABILITY.md](STOREFRONT_PORTABILITY.md) | Configurator performance and Shopify-adapter boundary |
| [../automation/content-agent/agent-contract.json](../automation/content-agent/agent-contract.json) | Content-agent states, write gate, and storefront freeze |

## Release and validation

| Document | Purpose |
| --- | --- |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Theme deployment checklist |
| [DEPLOYMENT-AUTOMATION.md](DEPLOYMENT-AUTOMATION.md) | Staging delivery after successful `LEAF CI` |
| [VALIDATION.md](VALIDATION.md) | Historical validation snapshot and release verification notes |
| [security-operations.md](security-operations.md) | Security operations notes |
| [METAFIELDS.md](METAFIELDS.md) | Metafield usage |
| [UNIFIED_CATALOG_SYNC.md](UNIFIED_CATALOG_SYNC.md) | Catalog sync contract |

## Nature Explorer and learning

| Document | Purpose |
| --- | --- |
| [../automation/nature-learning/README.md](../automation/nature-learning/README.md) | Publication, projection, and deploy workflow |
| [../automation/nature-learning/contract.md](../automation/nature-learning/contract.md) | Learning-pack schema and publication invariants |

## Headless pilot

| Document | Purpose |
| --- | --- |
| [HEADLESS_VENSO_PILOT.md](HEADLESS_VENSO_PILOT.md) | Hydrogen/Oxygen Venso pilot |
| [HEADLESS_ENTERPRISE_MIGRATION.md](HEADLESS_ENTERPRISE_MIGRATION.md) | Headless enterprise migration notes |
| [HEADLESS_3D_INTERIEUR_ENTERPRISE.md](HEADLESS_3D_INTERIEUR_ENTERPRISE.md) | 3D interior enterprise notes |
| [HEADLESS_ENTRY_GATEWAY.md](HEADLESS_ENTRY_GATEWAY.md) | Headless entry gateway |
| [PLANT_PHOTO_ANALYSIS.md](PLANT_PHOTO_ANALYSIS.md) | Plant photo analysis |
| [../headless/README.md](../headless/README.md) | Headless app setup, preview, and auth |
| [../headless/AGENTS.md](../headless/AGENTS.md) | Headless styling constraints |

## Product, SEO, and experience

| Document | Purpose |
| --- | --- |
| [SOLUTION_FIRST_CONFIGURATOR_STRATEGY.md](SOLUTION_FIRST_CONFIGURATOR_STRATEGY.md) | Configurator strategy |
| [SHOP-5.2.md](SHOP-5.2.md) | Shop 5.2 release scope |
| [RELATED_REPOSITORIES.md](RELATED_REPOSITORIES.md) | Historical related repositories |
| [research/seo-content-blueprint.md](research/seo-content-blueprint.md) | SEO content blueprint |
| [research/pflanzgefaesswelt-seo-20261220.md](research/pflanzgefaesswelt-seo-20261220.md) | Planter-world SEO research |

## Audits, reviews, and dated release notes

These files are historical evidence. They do not override the control plane.

- [audits/2026-09-15-content-ux.md](audits/2026-09-15-content-ux.md)
- [audits/SUPABASE_EXPLICIT_GRANTS_20261021.md](audits/SUPABASE_EXPLICIT_GRANTS_20261021.md)
- [reviews/2026-12-02-open-pr-audit.md](reviews/2026-12-02-open-pr-audit.md)
- [FINAL_MAIN_RELEASE_2026-12-19.md](FINAL_MAIN_RELEASE_2026-12-19.md)
- [RELEASE_QA_20261106.md](RELEASE_QA_20261106.md)
- [UNIFIED_EXPERIENCE_RELEASE_GATES_20261009.md](UNIFIED_EXPERIENCE_RELEASE_GATES_20261009.md)
