# Cloudflare RAG article retrieval pilot — disabled by default

Shopify remains the commerce runtime. This PR changes only the optional
server-side candidate lookup in the existing Supabase assistant, not Liquid,
theme settings, URLs, checkout, SEO or order processing.

The Cloudflare Worker proposes published blog article handles only.
Supabase verifies status and source citations and returns the canonical article
text, then ranks using existing logic. Product facts, Q&A, collection guides,
atoms, information blocks, article reading and learning data keep the established
local retrieval implementation. This is a staged article-only pilot, not full
RAG migration or semantic/vector retrieval.

No request is sent until `RAG_REMOTE_MODE=article` is set in the server secret
store. Configure `RAG_REMOTE_URL` to the verified
`https://leaferservice-rag.<account>.workers.dev/v1/retrieve`, the shared dedicated
`RAG_REMOTE_TOKEN` and `RAG_PUBLIC_TERMS`: only reviewed public horticulture
vocabulary, not names, customer identifiers, orders, addresses or contact data.
No raw query, history, path, images, user metadata or database credentials are sent.
The allowlist is empty by default. Server-side secrets must not be added to Git.
The 1.8 s deadline, status, content type, size, version, freshness and locale path
checks fail closed to native retrieval; fewer than three verified candidates also
fall back. Follow-up queries with conversation history remain local.

Before enabling:
1. Confirm the dedicated Worker/KV with an approved public DE/EN corpus only.
   Supabase source tables lack explicit language columns; verify translated
   documents against published localized Shopify routes instead of copying DE
   text into EN records. Source approval and citations are required.
2. Run the synthetic regression suite and evaluate real approved DE/EN questions
   against native retrieval. Verify Recall@3 and source relevance, long article
   summaries, unsupported queries, privacy, quota, timeout and 5xx tests.
3. Deploy staging, set dedicated secrets using provider secret stores, verify
   the exact Worker host. Do not enable the production pilot until parity and
   live domain/commerce gates pass; disable by removing RAG_REMOTE_MODE for
   immediate fallback.
4. Only then consider moving additional knowledge types. Never route checkout,
   cart, theme or merchant account API traffic through the Worker.

Local regression: node --test automation/codex/assistant-runtime.test.cjs
