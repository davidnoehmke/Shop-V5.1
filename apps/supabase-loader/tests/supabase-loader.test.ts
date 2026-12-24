import test from 'node:test'
import assert from 'node:assert/strict'

import { createSupabaseReadClient } from '../src/supabase-client.ts'
import { createHydrationRuntime } from '../src/hydration-runtime.ts'
import { BUILTIN_MODULES } from '../src/modules/index.ts'
import type { StorageLike } from '../src/types.ts'

/* --- Minimal zero-dependency DOM & Storage test harness --- */

class FakeStorage implements StorageLike {
  map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

class FakeElement {
  tagName: string
  className = ''
  textContent = ''
  hidden = false
  dataset: Record<string, string | undefined> = {}
  attributes = new Map<string, string>()
  childNodes: FakeElement[] = []
  events: Array<{ type: string; detail: unknown }> = []
  ownerDocument: FakeDocument

  constructor(doc: FakeDocument, tagName: string) {
    this.ownerDocument = doc
    this.tagName = tagName.toUpperCase()
  }

  appendChild(child: FakeElement): FakeElement {
    this.childNodes.push(child)
    return child
  }

  replaceChildren(...nodes: FakeElement[]): void {
    this.childNodes = [...nodes]
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value)
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name)
  }

  dispatchEvent(ev: CustomEvent): boolean {
    this.events.push({ type: ev.type, detail: ev.detail })
    return true
  }

  querySelector(selector: string): FakeElement | null {
    const attrMatch = selector.match(/^\[([a-z0-9-]+)\]$/i)
    if (!attrMatch) return null
    const attrName = attrMatch[1]!
    const queue = [...this.childNodes]
    while (queue.length > 0) {
      const node = queue.shift()!
      if (node.attributes.has(attrName)) return node
      queue.push(...node.childNodes)
    }
    return null
  }

  collectText(): string {
    return [this.textContent, ...this.childNodes.map((c) => c.collectText())].filter(Boolean).join(' ')
  }
}

class FakeDocument {
  createElement(tag: string): FakeElement {
    return new FakeElement(this, tag)
  }
}

function createShellSlot(
  doc: FakeDocument,
  moduleName: string,
  extraDataset: Record<string, string> = {}
): {
  slot: FakeElement
  skeleton: FakeElement
  fallback: FakeElement
  mount: FakeElement
} {
  const slot = doc.createElement('section')
  slot.dataset.leafAsyncModule = moduleName
  slot.dataset.leafSupabaseSlot = moduleName
  slot.dataset.leafLocale = 'de'
  Object.assign(slot.dataset, extraDataset)

  const skeleton = doc.createElement('div')
  skeleton.setAttribute('data-leaf-skeleton', '')
  const fallback = doc.createElement('div')
  fallback.setAttribute('data-leaf-fallback', '')
  fallback.textContent = 'Statischer Liquid-Fallback'
  const mount = doc.createElement('div')
  mount.setAttribute('data-leaf-mount', '')
  mount.hidden = true

  slot.appendChild(skeleton)
  slot.appendChild(fallback)
  slot.appendChild(mount)
  return { slot, skeleton, fallback, mount }
}

/* --- Supabase Client Tests --- */

test('SupabaseReadClient builds read-only PostgREST select & rpc requests with publishable apikey', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = []
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init })
    return new Response(JSON.stringify([{ handle: 'anthurium-mix', canonical_title: 'Anthurium Mix' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  }

  const client = createSupabaseReadClient({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test_key',
    fetchFn: fakeFetch,
    storage: new FakeStorage()
  })

  const res = await client.select<Array<{ handle: string }>>('storefront_product_content', {
    select: 'handle,canonical_title',
    filters: { handle: 'eq.anthurium-mix' },
    limit: 1
  })

  assert.equal(res.error, null)
  assert.equal(res.source, 'network')
  assert.equal(res.data?.[0]?.handle, 'anthurium-mix')
  assert.equal(calls.length, 1)
  assert.ok(calls[0]!.url.startsWith('https://example.supabase.co/rest/v1/storefront_product_content?'))
  assert.equal(calls[0]!.init?.credentials, 'omit')
  assert.equal((calls[0]!.init?.headers as Record<string, string>).apikey, 'sb_publishable_test_key')

  // Second call hits in-memory cache without another fetch
  const res2 = await client.select<Array<{ handle: string }>>('storefront_product_content', {
    select: 'handle,canonical_title',
    filters: { handle: 'eq.anthurium-mix' },
    limit: 1
  })
  assert.equal(res2.source, 'memory')
  assert.equal(calls.length, 1)
})

test('SupabaseReadClient supports sessionStorage hydration, SWR background refresh, and in-flight deduplication', async () => {
  let now = 1_000_000
  let fetchCount = 0
  const storage = new FakeStorage()

  const fakeFetch: typeof fetch = async () => {
    fetchCount++
    const current = fetchCount
    await new Promise((r) => setTimeout(r, 15))
    return new Response(JSON.stringify({ version: current }), { status: 200 })
  }

  const clientA = createSupabaseReadClient({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test',
    fetchFn: fakeFetch,
    storage,
    freshTtlMs: 1000,
    staleTtlMs: 5000,
    now: () => now
  })

  // Two parallel identical requests coalesce into 1 network request
  const [r1, r2] = await Promise.all([
    clientA.rpc<{ version: number }>('nature_learning_index'),
    clientA.rpc<{ version: number }>('nature_learning_index')
  ])
  assert.equal(fetchCount, 1)
  assert.equal(r1.data?.version, 1)
  assert.equal(r2.data?.version, 1)

  // New client instance reads warm sessionStorage within fresh TTL
  const clientB = createSupabaseReadClient({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test',
    fetchFn: fakeFetch,
    storage,
    freshTtlMs: 1000,
    staleTtlMs: 5000,
    now: () => now
  })
  const rSession = await clientB.rpc<{ version: number }>('nature_learning_index')
  assert.equal(rSession.source, 'session')
  assert.equal(rSession.data?.version, 1)
  assert.equal(fetchCount, 1)

  // Advance past freshTtlMs but within staleTtlMs -> immediate stale return + background revalidate
  now += 2000
  const rStale = await clientB.rpc<{ version: number }>('nature_learning_index')
  assert.equal(rStale.source, 'stale-revalidate')
  assert.equal(rStale.data?.version, 1)
  await new Promise((r) => setTimeout(r, 40))
  assert.equal(fetchCount, 2)

  const rRefreshed = await clientB.rpc<{ version: number }>('nature_learning_index')
  assert.equal(rRefreshed.source, 'memory')
  assert.equal(rRefreshed.data?.version, 2)
})

test('SupabaseReadClient handles HTTP failures and timeouts gracefully without throwing', async () => {
  const failingFetch: typeof fetch = async () => new Response('Service Unavailable', { status: 503 })
  const client = createSupabaseReadClient({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test',
    fetchFn: failingFetch,
    storage: null
  })

  const res = await client.select('storefront_product_content')
  assert.equal(res.data, null)
  assert.equal(res.source, 'error')
  assert.equal(res.error, 'Supabase HTTP 503')
})

/* --- Hydration Runtime & Builtin Modules Tests --- */

test('HydrationRuntime schedules visible slots via IntersectionObserver and idle slots via requestIdleCallback', async () => {
  const doc = new FakeDocument()
  const { slot: visibleSlot } = createShellSlot(doc, 'product-specs', {
    leafHydrate: 'visible',
    leafHandle: 'monstera-mix'
  })
  const { slot: idleSlot } = createShellSlot(doc, 'grow-calendar-preview', {
    leafHydrate: 'idle',
    leafLimit: '2'
  })

  let ioCallback: ((entries: Array<{ isIntersecting: boolean; target: unknown }>) => void) | null = null
  const observed: unknown[] = []
  class FakeIO {
    constructor(cb: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => void) {
      ioCallback = cb
    }
    observe(target: unknown): void {
      observed.push(target)
    }
    unobserve(): void {}
    disconnect(): void {}
  }

  const idleQueue: Array<() => void> = []
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input)
    if (url.includes('storefront_product_content')) {
      return new Response(
        JSON.stringify([
          {
            handle: 'monstera-mix',
            canonical_title: 'Monstera Aroid Substrat',
            subtitle: 'Luftig & strukturstabil',
            intro: 'Mineralisch-organische Mischung für kräftige Luftwurzeln.',
            primary_function: 'Wurzelbelüftung',
            mixing_ratio: '60% Rinde / 40% Bims',
            benefits: ['Kein Staunässerisiko', '<script>alert(1)</script> Sicher'],
            application_steps: ['Topf füllen', 'Leicht angießen']
          }
        ]),
        { status: 200 }
      )
    }
    return new Response(
      JSON.stringify([
        {
          slug: 'basilikum',
          names: { de: 'Basilikum', en: 'Basil' },
          category: 'herbs',
          cultivation_note_de: 'Warm und hell kultivieren.'
        }
      ]),
      { status: 200 }
    )
  }

  const client = createSupabaseReadClient({ fetchFn: fakeFetch, storage: null })
  const runtime = createHydrationRuntime({
    client,
    IntersectionObserverCtor: FakeIO as unknown as typeof IntersectionObserver,
    requestIdleCallbackFn: (cb) => {
      idleQueue.push(cb)
      return idleQueue.length
    }
  })
  for (const mod of BUILTIN_MODULES) runtime.register(mod)

  const fakeRoot = {
    querySelectorAll: () => [visibleSlot, idleSlot]
  } as unknown as ParentNode

  assert.equal(runtime.scan(fakeRoot), 2)
  assert.equal(observed.length, 1)
  assert.equal(observed[0], visibleSlot)
  assert.equal(idleQueue.length, 1)

  // Trigger intersection for visible slot
  ioCallback!([{ isIntersecting: true, target: visibleSlot }])
  // Trigger idle callback for idle slot
  idleQueue[0]!()

  await new Promise((r) => setTimeout(r, 25))

  assert.equal(visibleSlot.dataset.leafHydrated, 'ready')
  assert.equal(idleSlot.dataset.leafHydrated, 'ready')
  assert.equal(visibleSlot.events[0]?.type, 'leaf:supabase-hydrated')
  assert.match(visibleSlot.collectText(), /Monstera Aroid Substrat/)
  assert.match(idleSlot.collectText(), /Basilikum/)
})

test('HydrationRuntime preserves static Liquid fallback when Supabase is offline', async () => {
  const doc = new FakeDocument()
  const { slot, fallback, mount } = createShellSlot(doc, 'nature-explorer-summary', {
    leafHydrate: 'immediate'
  })

  const offlineClient = createSupabaseReadClient({
    fetchFn: async () => {
      throw new Error('Offline')
    },
    storage: null
  })

  const runtime = createHydrationRuntime({ client: offlineClient })
  for (const mod of BUILTIN_MODULES) runtime.register(mod)

  const state = await runtime.hydrateSlot(slot as unknown as HTMLElement)
  assert.equal(state, 'fallback')
  assert.equal(slot.dataset.leafHydrated, 'fallback')
  assert.equal(fallback.hidden, false)
  assert.equal(mount.hidden, true)
})

test('Ecosystem knowledge and Nature Explorer summary modules render Supabase records safely', async () => {
  const doc = new FakeDocument()
  const { slot: ecoSlot } = createShellSlot(doc, 'ecosystem-knowledge', { leafRegion: 'surtsey' })
  const { slot: natSlot } = createShellSlot(doc, 'nature-explorer-summary', { leafLimit: '2' })

  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input)
    if (url.includes('ecosystem_public_regions')) {
      return new Response(
        JSON.stringify([{ slug: 'surtsey', title_de: 'Surtsey 1963', biome: 'Vulkaninsel', summary_de: 'Junge Tephra-Böden.' }]),
        { status: 200 }
      )
    }
    if (url.includes('ecosystem_public_hotspots')) {
      return new Response(
        JSON.stringify([{ slug: 'tephra', region_slug: 'surtsey', title_de: 'Andosol-Pionierzone', category: 'Boden', teaser_de: 'Lava & Bims.' }]),
        { status: 200 }
      )
    }
    return new Response(
      JSON.stringify({
        scenarios: [
          { id: 'surtsey-1963', title_de: 'Surtsey 1963', era: '1963', soil_type: 'Andosol', summary_de: 'Primärsukzession auf Vulkanasche.' }
        ]
      }),
      { status: 200 }
    )
  }

  const client = createSupabaseReadClient({ fetchFn: fakeFetch, storage: null })
  const runtime = createHydrationRuntime({ client })
  for (const mod of BUILTIN_MODULES) runtime.register(mod)

  const [ecoState, natState] = await Promise.all([
    runtime.hydrateSlot(ecoSlot as unknown as HTMLElement),
    runtime.hydrateSlot(natSlot as unknown as HTMLElement)
  ])

  assert.equal(ecoState, 'ready')
  assert.equal(natState, 'ready')
  assert.match(ecoSlot.collectText(), /Surtsey 1963/)
  assert.match(ecoSlot.collectText(), /Andosol-Pionierzone/)
  assert.match(natSlot.collectText(), /Primärsukzession auf Vulkanasche/)
})

test('Nature Explorer summary resolves localized { de, en } title/summary objects without [object Object]', async () => {
  const doc = new FakeDocument()
  const { slot } = createShellSlot(doc, 'nature-explorer-summary', { leafLocale: 'en', leafLimit: '1' })

  const client = createSupabaseReadClient({
    storage: null,
    fetchFn: async () =>
      new Response(
        JSON.stringify({
          scenarios: [
            {
              id: 'amoc-and-gulf-stream',
              title: { de: 'Atlantikzirkulation', en: 'When Atlantic circulation changes' },
              summary: { de: 'DE Zusammenfassung', en: 'Explore present-day relationships.' }
            }
          ]
        }),
        { status: 200 }
      )
  })

  const runtime = createHydrationRuntime({ client })
  for (const mod of BUILTIN_MODULES) runtime.register(mod)

  const state = await runtime.hydrateSlot(slot as unknown as HTMLElement)
  assert.equal(state, 'ready')
  const rendered = slot.collectText()
  assert.match(rendered, /When Atlantic circulation changes/)
  assert.match(rendered, /Explore present-day relationships./)
  assert.doesNotMatch(rendered, /\[object Object\]/)
})

test('SupabaseReadClient isolates sessionStorage cache keys per Supabase baseUrl', async () => {
  const storage = new FakeStorage()
  const clientA = createSupabaseReadClient({
    url: 'https://project-a.supabase.co',
    publishableKey: 'sb_publishable_a',
    storage,
    fetchFn: async () => new Response(JSON.stringify([{ source: 'A' }]), { status: 200 })
  })
  const clientB = createSupabaseReadClient({
    url: 'https://project-b.supabase.co',
    publishableKey: 'sb_publishable_b',
    storage,
    fetchFn: async () => new Response(JSON.stringify([{ source: 'B' }]), { status: 200 })
  })

  const resA = await clientA.select<Array<{ source: string }>>('ecosystem_public_regions', { limit: 1 })
  const resB = await clientB.select<Array<{ source: string }>>('ecosystem_public_regions', { limit: 1 })
  assert.equal(resA.data?.[0]?.source, 'A')
  assert.equal(resB.data?.[0]?.source, 'B')
  assert.equal(resB.source, 'network')
})
