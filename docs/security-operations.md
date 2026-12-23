# Security operations and recovery

## Data boundaries

- Treat the storefront, published product knowledge and educational catalogue as explicitly public. Anonymous callers must never be able to modify those records. Expose only fields needed for the public UI; keep supplier cost, customer records, unpublished content and operational data separate from public projections.
- Treat user-owned projects, uploads and assistant conversations as private. Enforce ownership in the database and verify the same boundary in every server endpoint. A valid user session is not by itself authorization to read another user's record. White-label applications additionally need tenant membership checks and explicit tenant-scoped uniqueness and access policies, including Storage, RPC and exports.
- Keep payment entry and verification with the authorized commerce/payment backend; do not infer payment success from a browser redirect.
- Use explicit database grants and RLS together. Do not grant browser roles table-administration privileges. New public tables need a reviewed access and publication contract before deployment.
- The public product-profile API is gated by `private.storefront_product_publications`. Direct client access to the private schema is denied. A privileged reconciliation runner must read the full current profile ID set, verify every corresponding Shopify Admin product status and Online Store URL, and only then reconcile membership. `automation/catalog-sync/publication-gate.mjs` validates complete responses and builds a single guarded transaction. New profiles are hidden until verified, and withdrawn profiles must be removed promptly. This is not a real-time webhook by itself. Never use historical snapshots or incomplete results as permission to publish.

## Credentials and releases

- Use passkeys or MFA for administrative accounts wherever supported. Prefer separate deployment and service credentials, scoped to only the required permissions. Do not add a credential value to code, a public environment prefix, an issue, a console log or a CI artifact.
- Public/publishable API keys are identifiers for intentionally public API access, not security boundaries. Private/service keys must reside in server-only secret variables or the provider's managed secret store. Maintain different production and development credentials where feasible.
- If a private credential is discovered in a commit, treat it as compromised: contain the exposure, revoke/rotate with service owners, validate replacement credentials in the intended environment, and verify that the revoked credential is no longer accepted. Removing a commit alone cannot revoke a secret.
- Review isolated changes, run the database permission tests and credential scan, and deploy to a preview before any production change. Confirm catalog, published content, project ownership, assistant and checkout behavior. Do not weaken negative security tests to make a release pass.

## Backup and recovery checklist

Database backups and point-in-time recovery cover database state; do not assume that they restore file payloads in object storage. Verify the actual provider plan, snapshot availability and retention before promising a recovery objective.

1. Inventory required database schemas and persistent object-storage buckets using metadata only. Distinguish user-owned project files from temporary uploads; do not extend temporary-data retention merely to make a backup.
2. Keep any necessary retained-file backups encrypted, access-restricted, separate from the primary project and subject to the same retention/deletion policy. Do not export customer data or secrets to the repository, build artifacts or an unapproved storage destination.
3. Use an isolated non-production recovery environment with synthetic test records and files for routine restore drills. Never restore over production as a test. Test database constraints, access policies, public pages, two separate user identities, and retained-file integrity. Do not forward production communications or trigger payment/fulfillment during a restore.
4. Record the verified snapshot timestamp, restore target, test outcomes, recovery duration and outstanding gaps. A “backup exists” statement is not a successful restore test.

The manual `automation/encrypted-db-backup.sh` helper streams a custom-format `pg_dump` directly into GPG encryption, fails on incomplete dumps and refuses repository-local output. Use a provider-supported direct/session database connection with certificate validation, a compatible `pg_dump` client and an independently verified recipient key. It is not a complete managed-service backup: project settings, role provisioning and object-storage bytes require separate coverage. Do not schedule it until an approved persistent destination, credentials, retention and restore procedure are established.

## Continuous checks

Review new provider security findings, unexpected grants, exposed routes, dependency advisories and credential scan results. A discoverable schema object is not proof of leaked records; judge effective grants, row policies and the actual response. Investigate verified regressions promptly and preserve existing access for intentional public catalogue and SEO content.
