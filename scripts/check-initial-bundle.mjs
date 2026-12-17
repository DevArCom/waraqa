// Checks that pdf-lib (@cantoo/pdf-lib) stays out of the code the web app
// loads at startup: it may only arrive through import(), when pages are
// merged, extracted or deleted, or a file is saved.
//
// The startup code is the entry script in dist/index.html, the chunks it
// preloads, and every chunk those import statically. Run after build:web.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = 'dist'
// Strings found only in pdf-lib's own code.
const PDF_LIB = /Hopding\/pdf-lib|pdf-lib does not support/

const html = readFileSync(join(dist, 'index.html'), 'utf8')
const startup = new Set(
  [...html.matchAll(/<(?:script[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="\/([^"]+\.js)"/g)].map(
    (match) => match[1],
  ),
)
if (startup.size === 0) fail('No entry script found in dist/index.html.')

// Static imports only: `import "./x.js"` and `from "./x.js"`, not `import("./x.js")`.
const queue = [...startup]
while (queue.length > 0) {
  const chunk = queue.pop()
  const code = readFileSync(join(dist, chunk), 'utf8')
  const folder = chunk.slice(0, chunk.lastIndexOf('/') + 1)
  for (const [, path] of code.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g)) {
    const imported = folder + path
    if (!startup.has(imported)) {
      startup.add(imported)
      queue.push(imported)
    }
  }
}

const kb = (bytes) => `${(bytes / 1000).toFixed(2)} kB`
const size = (chunk) => {
  const code = readFileSync(join(dist, chunk))
  return { raw: code.byteLength, gzip: gzipSync(code).byteLength }
}

const leaked = [...startup].filter((chunk) => PDF_LIB.test(readFileSync(join(dist, chunk), 'utf8')))
if (leaked.length > 0) fail(`pdf-lib is in the startup code: ${leaked.join(', ')}. Load it with import() only.`)

// The marker must still match pdf-lib somewhere, or this check proves nothing.
const writer = readdirSync(join(dist, 'assets'))
  .filter((name) => name.endsWith('.js'))
  .map((name) => `assets/${name}`)
  .filter((chunk) => PDF_LIB.test(readFileSync(join(dist, chunk), 'utf8')))
if (writer.length === 0) fail('No chunk contains pdf-lib. Update the marker in scripts/check-initial-bundle.mjs.')

let total = { raw: 0, gzip: 0 }
console.log('Startup code:')
for (const chunk of [...startup].sort()) {
  const { raw, gzip } = size(chunk)
  total = { raw: total.raw + raw, gzip: total.gzip + gzip }
  console.log(`  ${chunk}  ${kb(raw)} (gzip ${kb(gzip)})`)
}
console.log(`  total  ${kb(total.raw)} (gzip ${kb(total.gzip)})`)
for (const chunk of writer) {
  const { raw, gzip } = size(chunk)
  console.log(`pdf-lib, loaded on demand: ${chunk}  ${kb(raw)} (gzip ${kb(gzip)})`)
}
console.log('pdf-lib stays out of the startup code.')

function fail(message) {
  console.log(`::error::${message}`)
  process.exit(1)
}
