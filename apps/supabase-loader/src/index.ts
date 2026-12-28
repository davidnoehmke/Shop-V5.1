import { createHydrationRuntime, type HydrationRuntime } from './hydration-runtime.ts'
import { BUILTIN_MODULES } from './modules/index.ts'
import { createSupabaseReadClient } from './supabase-client.ts'

declare global {
  interface Window {
    LeafSupabaseLoader?: HydrationRuntime & {
      createClient: typeof createSupabaseReadClient
      version: string
    }
  }
}

const runtime = createHydrationRuntime()
for (const mod of BUILTIN_MODULES) {
  runtime.register(mod)
}

if (typeof window !== 'undefined') {
  window.LeafSupabaseLoader = Object.assign(runtime, {
    createClient: createSupabaseReadClient,
    version: '1.0.0'
  })
  runtime.boot()
}

export { createHydrationRuntime, createSupabaseReadClient, BUILTIN_MODULES }
