import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const appDir = fileURLToPath(new URL('..', import.meta.url))
const repoRoot = resolve(appDir, '../..')
const outPath = resolve(repoRoot, 'assets/leaf-supabase-loader.js')
const check = process.argv.includes('--check')

const result = await build({
  entryPoints: [resolve(appDir, 'src/index.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  platform: 'browser',
  sourcemap: false,
  write: false,
  logLevel: 'warning',
  banner: {
    js: '/* LEAFerservice Hybrid Async Supabase Loader — generated from apps/supabase-loader/src/ */'
  }
})

const output = result.outputFiles[0].text
const bytes = Buffer.byteLength(output, 'utf8')

if (check) {
  const existing = await readFile(outPath, 'utf8').catch(() => '')
  if (existing !== output) {
    throw new Error('Generated asset assets/leaf-supabase-loader.js is out of date. Run: npm --prefix apps/supabase-loader run build')
  }
  console.log(`Verified assets/leaf-supabase-loader.js: ${bytes} bytes (${(bytes / 1024).toFixed(2)} KB)`)
} else {
  await writeFile(outPath, output, 'utf8')
  console.log(`Built assets/leaf-supabase-loader.js: ${bytes} bytes (${(bytes / 1024).toFixed(2)} KB)`)
}
