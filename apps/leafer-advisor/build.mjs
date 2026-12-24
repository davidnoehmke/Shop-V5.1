import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const app = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(app, '../..')
const check = process.argv.includes('--check')
const artifacts = new Map()

const js = await build({
  absWorkingDir: app,
  entryPoints: ['src/mount.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  sourcemap: false,
  write: false,
  logLevel: 'warning',
  legalComments: 'none',
  charset: 'utf8',
})
artifacts.set('leaf-leafer-advisor.js', js.outputFiles[0].text)

const css = await build({
  stdin: {
    contents: await readFile(resolve(app, 'src/leafer-advisor.css'), 'utf8'),
    loader: 'css',
  },
  minify: true,
  write: false,
  logLevel: 'warning',
})
artifacts.set('leaf-leafer-advisor.css', css.outputFiles[0].text)

for (const [filename, contents] of artifacts) {
  if (contents.includes('sourceMappingURL=')) {
    throw new Error(`Production storefront source maps are forbidden: ${filename}`)
  }
  const path = resolve(root, 'assets', filename)
  if (check) {
    if ((await readFile(path, 'utf8')) !== contents) {
      throw new Error(`Generated Shopify asset is stale: ${filename}`)
    }
  } else {
    await writeFile(path, contents)
  }
  console.log(`${check ? 'Verified' : 'Built'} ${filename}: ${Buffer.byteLength(contents)} bytes`)
}
