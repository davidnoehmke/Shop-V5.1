export type HydrationStrategy = 'visible' | 'idle' | 'immediate'

export type HydrationState = 'idle' | 'pending' | 'ready' | 'fallback'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface SupabaseClientConfig {
  url?: string
  publishableKey?: string
  timeoutMs?: number
  freshTtlMs?: number
  staleTtlMs?: number
  cachePrefix?: string
  fetchFn?: typeof fetch
  storage?: StorageLike | null
  now?: () => number
}

export interface CacheEntry<T> {
  data: T
  cachedAt: number
}

export interface QueryResult<T> {
  data: T | null
  error: string | null
  source: 'memory' | 'session' | 'network' | 'stale-revalidate' | 'error'
}

export interface SelectOptions {
  select?: string
  filters?: Record<string, string>
  order?: string
  limit?: number
  signal?: AbortSignal
  bypassCache?: boolean
}

export interface RpcOptions {
  args?: Record<string, unknown>
  method?: 'GET' | 'POST'
  signal?: AbortSignal
  bypassCache?: boolean
}

export interface SlotContext {
  element: HTMLElement
  moduleName: string
  locale: 'de' | 'en'
  params: Record<string, string>
  client: SupabaseReadClient
  signal?: AbortSignal
}

export interface AsyncModuleDefinition {
  name: string
  mount(ctx: SlotContext): Promise<boolean>
}

export interface SupabaseReadClient {
  readonly baseUrl: string
  select<T>(table: string, options?: SelectOptions): Promise<QueryResult<T>>
  rpc<T>(fnName: string, options?: RpcOptions): Promise<QueryResult<T>>
  clearCache(): void
}

/* --- LEAFerservice-SSOT Domain Models (public anon-readable views & tables) --- */

export interface ProductContentRecord {
  handle: string
  canonical_title: string | null
  subtitle: string | null
  intro: string | null
  primary_function: string | null
  mixing_ratio: string | null
  ingredients: unknown
  application_steps: unknown
  benefits: unknown
  use_cases: unknown
  faq: unknown
  verified_at: string | null
}

export type LocalizedText = string | { de?: string; en?: string }

export interface NatureLearningScenarioSummary {
  id: string
  slug?: string
  title_de?: string
  title_en?: string
  title?: LocalizedText
  summary_de?: string
  summary_en?: string
  summary?: LocalizedText
  era?: string
  region?: string
  soil_type?: string
}

export interface NatureLearningIndexPayload {
  release_id?: string
  published_at?: string
  scenario_count?: number
  scenarios?: NatureLearningScenarioSummary[]
  [key: string]: unknown
}

export interface EcosystemRegionRecord {
  slug: string
  title_de: string
  title_en: string | null
  biome: string | null
  summary_de: string | null
  ecological_role_de: string | null
  source_citations: unknown
}

export interface EcosystemHotspotRecord {
  slug: string
  region_slug: string | null
  title_de: string
  category: string | null
  teaser_de: string | null
  detail_de: string | null
  related_paths: unknown
}

export interface GrowCalendarCropRecord {
  slug: string
  names: Record<string, string> | null
  category: string | null
  timing: Record<string, unknown> | null
  cultivation_note_de: string | null
  cultivation_note_en: string | null
}
