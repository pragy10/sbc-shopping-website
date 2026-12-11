import { existsSync } from 'node:fs'
// Tests how well the free vision models read the supplier codes on the sample photos.
// 1. In one terminal:  npx wrangler login   (once)  then  npm run preview
// 2. In another:       node scripts/test-read-codes.mjs [folder] [password]
//    Defaults: folder = samples (or public/assets if samples/ doesn't exist), password = change-me-local
import { readdir, readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:8788'
const folder = process.argv[2] || (existsSync('samples') ? 'samples' : 'public/assets')
const password = process.argv[3] || 'change-me-local'
const models = (process.env.MODELS ||
  '@cf/meta/llama-3.2-11b-vision-instruct,@cf/meta/llama-4-scout-17b-16e-instruct,@cf/mistralai/mistral-small-3.1-24b-instruct').split(',')

// What each sample photo should come out as (checked by hand against codes.md).
// Files not listed are reported but not scored. null = no code on the photo.
const EXPECTED = {
  'WhatsApp Image 2026-12-10 at 22.41.03 (1).jpeg': ['LC', 1600],
  'WhatsApp Image 2026-12-10 at 22.41.03.jpeg': ['PC', 1810],
  'WhatsApp Image 2026-12-10 at 22.41.04 (1).jpeg': ['SSG', 2500],
  'WhatsApp Image 2026-12-10 at 22.41.04 (2).jpeg': ['O', 875],
  'WhatsApp Image 2026-12-10 at 22.41.04 (3).jpeg': ['ANI', 4100],
  'WhatsApp Image 2026-12-10 at 22.41.04.jpeg': ['DP', 1350],
  'nocode_11.jpeg': null,
}

const login = await fetch(`${BASE}/api/admin/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ password }),
})
if (!login.ok) throw new Error(`Login failed (${login.status}). Is "npm run preview" running?`)
const cookie = login.headers.get('set-cookie').split(';')[0]

const files = (await readdir(folder)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort()
const score = Object.fromEntries(models.map((m) => [m, { ok: 0, total: 0, ms: 0 }]))

for (const file of files) {
  const bytes = await readFile(join(folder, file))
  console.log(`\n=== ${file}`)
  for (const model of models) {
    const fd = new FormData()
    fd.append('image', new Blob([bytes], { type: extname(file).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg' }), file)
    fd.append('model', model)
    const res = await fetch(`${BASE}/api/admin/read-code`, { method: 'POST', body: fd, headers: { cookie } })
    const d = await res.json()
    const r = d.result || {}
    const short = model.split('/').pop()
    const scored = file in EXPECTED
    if (scored) score[model].total++
    score[model].ms += d.ms || 0
    if (d.error) {
      console.log(`  ${short.padEnd(36)} ERROR: ${d.error}`)
      continue
    }
    const want = EXPECTED[file]
    const looksRight = want === null ? r.status === 'none' : Boolean(want) && r.code === want[0] && r.price === want[1]
    if (scored && looksRight) score[model].ok++
    const mark = !scored ? '?' : looksRight ? '✓' : `✗ (want ${want ? want.join(' ') : 'no code'})`
    console.log(`  ${short.padEnd(36)} ${String(r.code).padEnd(4)} ${String(r.price ?? '-').padStart(6)}  ${r.status.padEnd(6)} ${mark}  read: ${JSON.stringify((d.text || '').slice(0, 90))}`)
  }
}

console.log('\n=== Summary (✓ = matches the codes.md example price)')
for (const [m, s] of Object.entries(score))
  console.log(`  ${m.split('/').pop().padEnd(36)} ${s.ok}/${s.total} correct, avg ${s.total ? Math.round(s.ms / s.total) : 0} ms`)
