# Supabase

Supabase is the editable source of truth for LEAFerservice product, content, SEO,
configurator, and Nature Explorer learning data. GitHub versions the schema,
policies, and Edge Functions. Shopify receives approved projections.

| Path | Role |
| --- | --- |
| `migrations/` | Versioned SQL. Filenames must match `^[0-9]{14}_[a-z0-9_]+\.sql$`. |
| `functions/` | Edge Functions used by the storefront, assistant, advisor, and admin control plane. |
| `config.toml` | Function and local project configuration. |

Binding rules: `docs/SOURCE_OF_TRUTH.md` and `docs/CHATGPT-CONTROL-PLANE.md`.

Nature Explorer learning publications are defined in
`migrations/20261202220526_nature_learning_publications.sql` and projected into
the Shopify theme by `automation/nature-learning/`. Do not treat generated theme
files as the editable scientific source.

Never commit service-role keys or other backend secrets. Permission regressions
are covered by `automation/db-permissions/`.
