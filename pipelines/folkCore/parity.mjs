// Checks that the Rust converters (src/vendors/folk-core) give the same
// results as the TypeScript ones in src/core/convert/formats, on the format
// examples, on every example converted to every other format, on hand-written
// edge cases and on random input.
// Run with `pnpm test:parity`, after `pnpm wasm` if the Rust code changed.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const alias = [
  { find: '@states/stores/core', replacement: `${root}pipelines/folkCore/coreStub.mjs` },
  ...['core', 'states', 'utils', 'vendors', 'i18n'].map((d) => ({
    find: `@${d}`,
    replacement: `${root}src/${d}`,
  })),
]
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  resolve: { alias },
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
})

const formatFiles = {
  lrc: 'lrc',
  lrcA2: 'lrca2',
  yrc: 'yrc',
  qrc: 'qrc',
  lyl: 'lyl',
  lys: 'lys',
  lqe: 'lqe',
  spl: 'spl',
}
const keys = Object.keys(formatFiles)
const ts = {}
for (const [key, file] of Object.entries(formatFiles)) {
  const mod = await server.ssrLoadModule(`/src/core/convert/formats/${file}.ts`)
  ts[key] = Object.values(mod).find((v) => v && typeof v.parser === 'function')
}
const wasm = await import(`${root}src/vendors/folk-core/folk_core.js`)
await wasm.default({
  module_or_path: readFileSync(`${root}src/vendors/folk-core/folk_core_bg.wasm`),
})
const manifest = JSON.parse(readFileSync(`${root}src/core/convert/manifest.json`, 'utf8'))

// Ids are random; the Rust parsers leave them for the store to assign.
// Keys are sorted so field order does not matter.
const plain = (data) =>
  JSON.parse(
    JSON.stringify(data, (k, v) => {
      if (k === 'id') return undefined
      if (v && typeof v === 'object' && !Array.isArray(v))
        return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      return v
    }),
  )
const quiet = (fn) => {
  const log = console.log
  console.log = () => {}
  try {
    return fn()
  } finally {
    console.log = log
  }
}
const tsParse = (key, text) => quiet(() => plain(ts[key].parser(text)))
const rsParse = (key, text) => plain(JSON.parse(wasm.parseLyrics(key, text)))
// LQE's TypeScript stringifier changes the lines it is given, so pass copies.
const tsStringify = (key, data) => quiet(() => ts[key].stringifier(structuredClone(data)))
const rsStringify = (key, data) => wasm.stringifyLyrics(key, JSON.stringify(data))

let checks = 0
const failures = []
function check(what, key, input, a, b) {
  checks++
  const sa = JSON.stringify(a)
  const sb = JSON.stringify(b)
  if (sa === sb) return
  failures.push({ what, key, input, typescript: sa, rust: sb })
}
function compareParse(key, text) {
  const a = tsParse(key, text)
  check('parse', key, text, a, rsParse(key, text))
  return a
}
function compareStringify(key, data) {
  check('stringify', key, data, tsStringify(key, data), rsStringify(key, data))
}

// The format examples, and each one written out in every format and read back.
const corpus = []
for (const key of keys) corpus.push([key, manifest[key].example])
for (const [from, text] of [...corpus]) {
  const data = tsParse(from, text)
  for (const to of keys) corpus.push([to, tsStringify(to, data)])
}

// Edge cases.
const edge = [
  '',
  '\n\n',
  '\uFEFF[00:01.00]bom',
  '[00:01.00]\r\n[00:02.00]crlf\r\n',
  '[ti:Title]\n[ar:A]\n[length:00:10.00]\n[00:01.00]x',
  '[00:01.00]（全角）',
  '[00:01.00](half)',
  '# comment\n{json}\n[00:01.00]a',
  '[0:1.5]short',
  '[100:00.000]long',
  '[00:01.00]<00:01.00> lead <00:02.00>trail <00:03.00>',
  '[00:01.00]   <00:01.00>a<00:02.00>   ',
  '[1,2](1,1,0) a (2,1,0)b ',
  '[1,2] a (1,1)b (2,1)',
  '[1,2](x,1,0)bad',
  '[type:LyricifyLines]\n[1,2](bg)\n[3,4] sp ',
  '[9]x(1,2)',
  '[5] a (1,2) b (3,4)',
  '[6](a(1,2) b)(3,4)',
  '[0] (1,2)',
  '[0](1,2)',
  '[Lyricify Quick Export]\n[lyrics: format@Lyricify Syllable]\n[1]a(100,1)\n[1]b(200,1)\n[translation: format@LRC]\n[00:00.200]tb\n[00:00.100]ta\n[pronunciation: format@LRC]\nbad\n[00:00.100]ra',
  '[00:01.000][00:03.000]a [00:02.000]b[00:02.500]\ntrans\n[00:03.000]roman\nextra',
  '[00:01.00012]<00:01.00012>a[00:02.00012] // note',
  'http://x [00:01.000]a',
  '[00:01.000]a\n[00:01.000]b\n[00:01.000]c',
]
for (const text of edge) for (const key of keys) corpus.push([key, text])

// Random input from format-shaped pieces. Pieces that send the TypeScript
// LRC A2 / SPL tokenizers into an endless loop are left out for those formats.
let seed = 0x5eed
const rand = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed % n)
const pieces = [
  '[00:01.00]',
  '[01:02.345]',
  '[0:3.5]',
  '<00:01.50>',
  '<00:02.000>',
  '[ti:x]',
  '[a:b]',
  '[length:00:05.00]',
  '[12,34]',
  '[0]',
  '[4]',
  '[7]',
  '[10]',
  '(12,34)',
  '(5,6,0)',
  '(',
  ')',
  '（',
  '）',
  ' ',
  '  ',
  'abc',
  'é',
  '歌',
  '\n',
  '\r\n',
  '//',
  '#',
  '{',
  '[lyrics: format@Lyricify Syllable]',
  '[translation: format@LRC]',
  '[pronunciation: format@LRC]',
]
const hangs = { lrcA2: /<|\[[^0]/, spl: /<|\[|\]/ }
for (let i = 0; i < 4000; i++) {
  const key = keys[i % keys.length]
  let text = ''
  const n = 1 + rand(14)
  for (let j = 0; j < n; j++) {
    let p = pieces[rand(pieces.length)]
    if (hangs[key]?.test(p) && !/^[<[]\d+:\d+\.\d+[>\]]$/.test(p)) p = 'x'
    text += p
  }
  corpus.push([key, text])
}

for (const [key, text] of corpus) {
  const data = compareParse(key, text)
  for (const to of keys) compareStringify(to, data)
}

await server.close()
console.log(`${checks} checks, ${failures.length} failed`)
if (failures.length) {
  const shown = new Set()
  for (const f of failures) {
    const kind = `${f.what} ${f.key}`
    if (shown.has(kind)) continue
    shown.add(kind)
    console.log(`\n--- ${kind}\ninput: ${JSON.stringify(f.input).slice(0, 400)}`)
    console.log(`ts:   ${f.typescript.slice(0, 600)}\nrust: ${f.rust.slice(0, 600)}`)
  }
  process.exit(1)
}
