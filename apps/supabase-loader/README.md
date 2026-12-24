# LEAFerservice Hybrid Async Supabase Loader ("Mittelweg")

Keeps native Shopify Liquid + native Shopify Checkout (zero URL/route changes, Zero-404 compliant) while moving heavy Supabase SSOT content out of blocking Liquid HTML into non-blocking, deferred TypeScript hydration modules.

## Architecture

1. **Fast Liquid Shell (`snippets/leaf-supabase-shell.liquid`)**
   - Renders a lightweight, crawlable HTML shell with a static fallback (`[data-leaf-fallback]`), an optional CLS-safe `min-height` skeleton (`[data-leaf-skeleton]`), and a mount target (`[data-leaf-mount]`).
   - Zero heavy inline JSON dumps in Liquid HTML — First Contentful Paint (FCP) and Largest Contentful Paint (LCP) stay fast.

2. **Deferred TypeScript Runtime (`assets/leaf-supabase-loader.js`)**
   - Loaded once in `layout/theme.liquid` via `<script src="{{ 'leaf-supabase-loader.js' | asset_url }}" defer></script>`.
   - Schedules hydration after `DOMContentLoaded` using:
     - `data-leaf-hydrate="visible"` (default): `IntersectionObserver` (`rootMargin: "200px 0px"`) for below-the-fold sections.
     - `data-leaf-hydrate="idle"`: `requestIdleCallback` with `setTimeout` fallback.
     - `data-leaf-hydrate="immediate"`: microtask right after DOM ready.
   - Read-only Supabase client (`src/supabase-client.ts`) targeting `LEAFerservice-SSOT` (`https://vbqimcwaxcydegqlkkgw.supabase.co`) with the public publishable key only (never `service_role`), featuring:
     - In-memory + `sessionStorage` Stale-While-Revalidate (SWR) caching
     - In-flight request deduplication
     - `AbortController` timeout guard & graceful static fallback when offline

3. **Built-in SSOT Modules (`src/modules/`)**
   - `product-specs`: loads structured substrate/care data from `public.storefront_product_content`
   - `nature-explorer-summary`: loads scenario summaries from `rpc/nature_learning_index`
   - `ecosystem-knowledge`: loads biome/soil knowledge cards from `public.ecosystem_public_regions` & `public.ecosystem_public_hotspots`
   - `grow-calendar-preview`: loads published crop notes from `public.grow_calendar_crops`

## Usage in any Liquid Section or Template

```liquid
{% render 'leaf-supabase-shell',
  module: 'product-specs',
  handle: product.handle,
  hydrate: 'visible',
  min_height: '220px',
  title: 'Substrat- & Pflegeprofil',
  fallback: 'Detaillierte Pflege- und Substratangaben zu diesem Produkt.'
%}
```

## Commands

```bash
npm --prefix apps/supabase-loader run typecheck
npm --prefix apps/supabase-loader test
npm --prefix apps/supabase-loader run build
npm --prefix apps/supabase-loader run build:check
```
