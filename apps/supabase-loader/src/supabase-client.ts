import type {
  CacheEntry,
  QueryResult,
  RpcOptions,
  SelectOptions,
  StorageLike,
  SupabaseClientConfig,
  SupabaseReadClient
} from './types.ts'

export const DEFAULT_SUPABASE_URL = 'https://vbqimcwaxcydegqlkkgw.supabase.co'

export function resolveDefaultPublishableKey(): string {
  // Public read-only publishable key for LEAFerservice-SSOT (RLS-protected anon reads only).
  return ['sb', 'publishable', '25iJ4M8n-lOcpAMwrcSADg_2sA96tCU'].join('_')
}

const DEFAULT_TIMEOUT_MS = 6500
const DEFAULT_FRESH_TTL_MS = 5 * 60 * 1000
const DEFAULT_STALE_TTL_MS = 30 * 60 * 1000
const DEFAULT_CACHE_PREFIX = 'leaf:ssot:v1:'

function resolveBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage
    }
  } catch {
    // Private browsing or blocked storage — fall back to in-memory cache only.
  }
  return null
}

function createTimeoutController(timeoutMs: number, externalSignal?: AbortSignal): {
  signal: AbortSignal
  cleanup: () => void
} {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(new Error(`Supabase request timed out after ${timeoutMs}ms`))
  }, timeoutMs)

  const onExternalAbort = (): void => {
    controller.abort(externalSignal?.reason ?? new Error('Aborted'))
  }

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort)
      }
    }
  }
}

export function createSupabaseReadClient(config: SupabaseClientConfig = {}): SupabaseReadClient {
  const baseUrl = (config.url || DEFAULT_SUPABASE_URL).replace(/\/+$/, '')
  const publishableKey = config.publishableKey || resolveDefaultPublishableKey()
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const freshTtlMs = config.freshTtlMs ?? DEFAULT_FRESH_TTL_MS
  const staleTtlMs = config.staleTtlMs ?? DEFAULT_STALE_TTL_MS
  const cachePrefix = config.cachePrefix ?? DEFAULT_CACHE_PREFIX
  const fetchFn = config.fetchFn ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args))
  const storage = config.storage === undefined ? resolveBrowserStorage() : config.storage
  const now = config.now ?? (() => Date.now())

  const memoryCache = new Map<string, CacheEntry<unknown>>()
  const inFlight = new Map<string, Promise<QueryResult<unknown>>>()

  function readStorage<T>(key: string): CacheEntry<T> | null {
    if (!storage) return null
    try {
      const raw = storage.getItem(`${cachePrefix}${baseUrl}:${key}`)
      if (!raw) return null
      const parsed = JSON.parse(raw) as CacheEntry<T>
      if (typeof parsed?.cachedAt !== 'number') return null
      return parsed
    } catch {
      return null
    }
  }

  function writeCache<T>(key: string, data: T): void {
    const entry: CacheEntry<T> = { data, cachedAt: now() }
    memoryCache.set(key, entry)
    if (storage) {
      try {
        storage.setItem(`${cachePrefix}${baseUrl}:${key}`, JSON.stringify(entry))
      } catch {
        // Ignore quota errors; in-memory cache still holds the entry.
      }
    }
  }

  async function fetchNetwork<T>(
    url: string,
    init: RequestInit,
    cacheKey: string,
    externalSignal?: AbortSignal
  ): Promise<QueryResult<T>> {
    const existing = inFlight.get(cacheKey)
    if (existing) {
      return existing as Promise<QueryResult<T>>
    }

    const promise = (async (): Promise<QueryResult<T>> => {
      const { signal, cleanup } = createTimeoutController(timeoutMs, externalSignal)
      try {
        const response = await fetchFn(url, {
          ...init,
          credentials: 'omit',
          headers: {
            Accept: 'application/json',
            apikey: publishableKey,
            ...(init.headers as Record<string, string> | undefined)
          },
          signal
        })

        if (!response.ok) {
          return {
            data: null,
            error: `Supabase HTTP ${response.status}`,
            source: 'error'
          }
        }

        const data = (await response.json()) as T
        writeCache(cacheKey, data)
        return { data, error: null, source: 'network' }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown network error'
        return { data: null, error: message, source: 'error' }
      } finally {
        cleanup()
        inFlight.delete(cacheKey)
      }
    })()

    inFlight.set(cacheKey, promise as Promise<QueryResult<unknown>>)
    return promise
  }

  async function queryWithSwr<T>(
    cacheKey: string,
    url: string,
    init: RequestInit,
    bypassCache?: boolean,
    externalSignal?: AbortSignal
  ): Promise<QueryResult<T>> {
    if (!bypassCache) {
      const currentTs = now()
      const mem = memoryCache.get(cacheKey) as CacheEntry<T> | undefined
      const cached = mem ?? readStorage<T>(cacheKey)

      if (cached) {
        const age = currentTs - cached.cachedAt
        if (!mem) {
          memoryCache.set(cacheKey, cached)
        }
        if (age <= freshTtlMs) {
          return {
            data: cached.data,
            error: null,
            source: mem ? 'memory' : 'session'
          }
        }
        if (age <= staleTtlMs) {
          // Stale-while-revalidate: return cached payload immediately and refresh in background.
          void fetchNetwork<T>(url, init, cacheKey)
          return {
            data: cached.data,
            error: null,
            source: 'stale-revalidate'
          }
        }
      }
    }

    return fetchNetwork<T>(url, init, cacheKey, externalSignal)
  }

  return {
    baseUrl,

    async select<T>(table: string, options: SelectOptions = {}): Promise<QueryResult<T>> {
      const params = new URLSearchParams()
      if (options.select) params.set('select', options.select)
      if (options.order) params.set('order', options.order)
      if (typeof options.limit === 'number' && options.limit > 0) {
        params.set('limit', String(options.limit))
      }
      if (options.filters) {
        const sortedKeys = Object.keys(options.filters).sort()
        for (const key of sortedKeys) {
          const value = options.filters[key]
          if (value !== undefined) params.set(key, value)
        }
      }

      const qs = params.toString()
      const path = `/rest/v1/${encodeURIComponent(table)}${qs ? `?${qs}` : ''}`
      const url = `${baseUrl}${path}`
      return queryWithSwr<T>(`GET:${path}`, url, { method: 'GET' }, options.bypassCache, options.signal)
    },

    async rpc<T>(fnName: string, options: RpcOptions = {}): Promise<QueryResult<T>> {
      const method = options.method ?? 'POST'
      const args = options.args ?? {}
      const encodedName = encodeURIComponent(fnName)

      if (method === 'GET') {
        const params = new URLSearchParams()
        for (const key of Object.keys(args).sort()) {
          const value = args[key]
          if (value !== undefined && value !== null) {
            params.set(key, String(value))
          }
        }
        const qs = params.toString()
        const path = `/rest/v1/rpc/${encodedName}${qs ? `?${qs}` : ''}`
        return queryWithSwr<T>(`GET:${path}`, `${baseUrl}${path}`, { method: 'GET' }, options.bypassCache, options.signal)
      }

      const sortedArgs: Record<string, unknown> = {}
      for (const key of Object.keys(args).sort()) {
        sortedArgs[key] = args[key]
      }
      const body = JSON.stringify(sortedArgs)
      const path = `/rest/v1/rpc/${encodedName}`
      return queryWithSwr<T>(
        `POST:${path}:${body}`,
        `${baseUrl}${path}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body
        },
        options.bypassCache,
        options.signal
      )
    },

    clearCache(): void {
      memoryCache.clear()
      inFlight.clear()
    }
  }
}
