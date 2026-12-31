# Context7: LLM development documentation

Context7 supplies current, version-specific developer docs to coding agents,
not a new language model or a product/plant knowledge base. It is intentionally
outside the customer-facing storefront.

## Enablement

- In ChatGPT, prefer the existing Context7 connector (resolve library ID, query
  docs). It has no additional storefront setup.
- In a trusted checkout, Codex can load the project MCP configuration at
  `.codex/config.toml`. The hosted connection is optional; the explicit allowlist
  exposes only `resolve-library-id` and `query-docs`.
- Verify the effective configuration with `codex mcp get context7`, then ask a
  coding question about a dependency at its installed version. A successful
  configuration read is not a successful live documentation call.
- The anonymous endpoint is the default. If your account requires a higher
  quota, use a separate personal Codex configuration with an environment
  variable or the official Context7 plugin/OAuth. For manual bearer auth add
  `bearer_token_env_var = "CONTEXT7_API_KEY"` under the server in your personal
  configuration and supply the environment variable outside version control.
  Never commit the value. Confirm any paid plan before enabling it.
- Restricted CI runners can lack outbound access. Do not change workflow
  permissions or open network access for Context7; fall back to official docs
  and local versioned types/tests. The Shop release gates remain unchanged.

## Usage

1. Read the actual dependency version from the relevant manifest or lockfile
   (for example `headless/package.json`).
2. Resolve the public library ID; query one focused API question with the
   installed version and language.
3. Check any returned examples against local code/types and record the
   documentation source/version in the PR as relevant.
4. Implement the smallest change and run targeted regression tests and the
   required repository gates. Documentation results cannot authorize writes.

This is useful for Shopify Hydrogen/Storefront API, React Router, Supabase,
security and structured-data implementations. It does not generate factual SEO
or product metadata, perform product sync, or guarantee rankings. Business data
continues to come from the approved Supabase/Shopify paths.

## Boundaries

No browser endpoint, assistant prompt, customer data, external write tool, new
package, database migration, or deployment workflow is added. No credentials
are stored. The connector is not required for builds or storefront traffic.
CI configuration is unchanged; in a restricted environment only the existing
ChatGPT connector may be able to access Context7.

## References

- https://github.com/upstash/context7/blob/master/docs/clients/codex.mdx
- https://developers.openai.com/codex/mcp/
- https://developers.openai.com/codex/config-reference/
