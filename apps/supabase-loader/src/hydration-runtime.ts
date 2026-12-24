import { createSupabaseReadClient } from './supabase-client.ts'
import type {
  AsyncModuleDefinition,
  HydrationState,
  HydrationStrategy,
  SlotContext,
  SupabaseClientConfig,
  SupabaseReadClient
} from './types.ts'

export interface HydrationRuntimeOptions {
  root?: ParentNode
  client?: SupabaseReadClient
  clientConfig?: SupabaseClientConfig
  intersectionRootMargin?: string
  idleTimeoutMs?: number
  IntersectionObserverCtor?: typeof IntersectionObserver | null
  requestIdleCallbackFn?: ((cb: () => void, opts?: { timeout: number }) => number) | null
  setTimeoutFn?: typeof setTimeout
}

export interface HydrationRuntime {
  readonly client: SupabaseReadClient
  register(moduleDef: AsyncModuleDefinition): void
  hydrateSlot(element: HTMLElement): Promise<HydrationState>
  scan(root?: ParentNode): number
  boot(): void
  destroy(): void
}

const SLOT_SELECTOR = '[data-leaf-async-module], [data-leaf-supabase-slot]'

function detectLocale(el: HTMLElement): 'de' | 'en' {
  const attr = el.dataset.leafLocale || (typeof document !== 'undefined' ? document.documentElement.lang : '')
  return attr && attr.toLowerCase().startsWith('en') ? 'en' : 'de'
}

function parseSlotParams(el: HTMLElement): Record<string, string> {
  const params: Record<string, string> = {}
  const rawJson = el.dataset.leafParams
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v !== undefined && v !== null) params[k] = String(v)
        }
      }
    } catch {
      // Ignore malformed JSON; fall back to individual data-* attributes.
    }
  }
  for (const [key, value] of Object.entries(el.dataset)) {
    if (value === undefined) continue
    if (key.startsWith('leafParam') && key.length > 'leafParam'.length) {
      const rawName = key.slice('leafParam'.length)
      const normalized = rawName.charAt(0).toLowerCase() + rawName.slice(1)
      params[normalized] = value
    }
  }
  if (el.dataset.leafHandle && !params.handle) params.handle = el.dataset.leafHandle
  if (el.dataset.leafScenario && !params.scenario) params.scenario = el.dataset.leafScenario
  if (el.dataset.leafRegion && !params.region) params.region = el.dataset.leafRegion
  if (el.dataset.leafLimit && !params.limit) params.limit = el.dataset.leafLimit
  return params
}

function resolveStrategy(el: HTMLElement): HydrationStrategy {
  const raw = (el.dataset.leafHydrate || 'visible').toLowerCase()
  if (raw === 'idle' || raw === 'immediate' || raw === 'visible') return raw
  return 'visible'
}

function resolveClientForSlot(defaultClient: SupabaseReadClient, el: HTMLElement): SupabaseReadClient {
  const customUrl = el.dataset.supabaseUrl
  const customKey = el.dataset.supabaseKey
  if (!customUrl && !customKey) return defaultClient
  return createSupabaseReadClient({
    url: customUrl || defaultClient.baseUrl,
    publishableKey: customKey || undefined
  })
}

export function createHydrationRuntime(options: HydrationRuntimeOptions = {}): HydrationRuntime {
  const client = options.client ?? createSupabaseReadClient(options.clientConfig)
  const modules = new Map<string, AsyncModuleDefinition>()
  const scheduled = new WeakSet<HTMLElement>()
  const intersectionRootMargin = options.intersectionRootMargin ?? '200px 0px'
  const idleTimeoutMs = options.idleTimeoutMs ?? 1500
  const setTimeoutFn = options.setTimeoutFn ?? ((fn: () => void, ms?: number) => globalThis.setTimeout(fn, ms))

  const idleFn =
    options.requestIdleCallbackFn !== undefined
      ? options.requestIdleCallbackFn
      : typeof window !== 'undefined' && typeof (window as unknown as { requestIdleCallback?: unknown }).requestIdleCallback === 'function'
        ? (cb: () => void, opts?: { timeout: number }) =>
            (window as unknown as { requestIdleCallback: (c: () => void, o?: { timeout: number }) => number }).requestIdleCallback(cb, opts)
        : null

  const IOCtor =
    options.IntersectionObserverCtor !== undefined
      ? options.IntersectionObserverCtor
      : typeof IntersectionObserver !== 'undefined'
        ? IntersectionObserver
        : null

  let observer: IntersectionObserver | null = null

  function ensureObserver(): IntersectionObserver | null {
    if (!IOCtor) return null
    if (!observer) {
      observer = new IOCtor(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement
              observer?.unobserve(target)
              void hydrateSlot(target)
            }
          }
        },
        { rootMargin: intersectionRootMargin }
      )
    }
    return observer
  }

  function scheduleIdle(task: () => void): void {
    if (idleFn) {
      idleFn(task, { timeout: idleTimeoutMs })
    } else {
      setTimeoutFn(task, 120)
    }
  }

  async function hydrateSlot(element: HTMLElement): Promise<HydrationState> {
    const existing = element.dataset.leafHydrated as HydrationState | undefined
    if (existing === 'ready' || existing === 'pending') {
      return existing
    }

    const moduleName = (element.dataset.leafAsyncModule || element.dataset.leafSupabaseSlot || '').trim()
    const mod = modules.get(moduleName)
    if (!mod) {
      element.dataset.leafHydrated = 'fallback'
      return 'fallback'
    }

    element.dataset.leafHydrated = 'pending'
    element.setAttribute('aria-busy', 'true')

    const ctx: SlotContext = {
      element,
      moduleName,
      locale: detectLocale(element),
      params: parseSlotParams(element),
      client: resolveClientForSlot(client, element)
    }

    try {
      const mounted = await mod.mount(ctx)
      const state: HydrationState = mounted ? 'ready' : 'fallback'
      element.dataset.leafHydrated = state
      element.removeAttribute('aria-busy')
      if (mounted) {
        element.dispatchEvent(
          new CustomEvent('leaf:supabase-hydrated', {
            bubbles: true,
            detail: { module: moduleName }
          })
        )
      }
      return state
    } catch {
      // Keep static Liquid fallback intact on any failure.
      element.dataset.leafHydrated = 'fallback'
      element.removeAttribute('aria-busy')
      return 'fallback'
    }
  }

  function scheduleSlot(element: HTMLElement): void {
    if (scheduled.has(element)) return
    const state = element.dataset.leafHydrated as HydrationState | undefined
    if (state === 'ready' || state === 'pending') return

    scheduled.add(element)
    const strategy = resolveStrategy(element)

    if (strategy === 'immediate') {
      queueMicrotask(() => {
        void hydrateSlot(element)
      })
      return
    }

    if (strategy === 'idle') {
      scheduleIdle(() => {
        void hydrateSlot(element)
      })
      return
    }

    // Default: 'visible' — hydrate just before entering viewport so FCP/LCP stay untouched.
    const io = ensureObserver()
    if (io) {
      io.observe(element)
    } else {
      scheduleIdle(() => {
        void hydrateSlot(element)
      })
    }
  }

  function scan(root?: ParentNode): number {
    const scope = root ?? options.root ?? (typeof document !== 'undefined' ? document : null)
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0
    const nodes = scope.querySelectorAll<HTMLElement>(SLOT_SELECTOR)
    let count = 0
    nodes.forEach((el) => {
      scheduleSlot(el)
      count++
    })
    return count
  }

  function boot(): void {
    if (typeof document === 'undefined') {
      scan()
      return
    }
    if (document.readyState === 'loading') {
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          scan()
        },
        { once: true }
      )
    } else {
      scan()
    }
  }

  function destroy(): void {
    if (observer) {
      observer.disconnect()
      observer = null
    }
  }

  return {
    client,
    register(moduleDef: AsyncModuleDefinition): void {
      modules.set(moduleDef.name, moduleDef)
    },
    hydrateSlot,
    scan,
    boot,
    destroy
  }
}
