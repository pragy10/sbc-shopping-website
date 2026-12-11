// Run: npm run test:pricing. Checks the price rules against the examples in codes.md.
import { priceFromText, suggestName } from '../functions/_lib/pricing.js'

const cases = [
  ['PC 905 GOLD POLISH PREMIUM QUALITY BRASS METAL', 'PC', 1810],
  ['Lc:1016020\nDiamond Finish\nChangeable Stones', 'LC', 1600],
  ['Dp 813507\nDiamond replica neckset', 'DP', 1350],
  ['SSG102500\nJadau kundan set', 'SSG', 2500],
  ['Cz combo set\nO\n250', 'O', 875],
  ['O 251', 'O', 878.5],
  ['Ani 2050\nDoublet Neckset', 'ANI', 4100],
  ['LC 1016020', 'LC', 1600],
  ['', null, null],
  ['Jadau kundan set', null, null],
  ['GOLD POLISH 2024 COLLECTION', null, null],
]
let fail = 0
for (const [text, code, price] of cases) {
  const r = priceFromText(text)
  const ok = r.code === code && r.price === price
  if (!ok) fail++
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${JSON.stringify(text).slice(0, 40).padEnd(42)} → ${r.code ?? 'none'} ${r.price ?? '-'} (${r.status})  ${r.steps.join(' | ')}`,
  )
}
const n = suggestName('Lc:1016020\nDiamond Finish\nChangeable Stones', 'Lc:1016020')
console.log(n === 'Diamond Finish Changeable Stones' ? 'PASS' : 'FAIL', ' name suggestion →', n)
if (n !== 'Diamond Finish Changeable Stones') fail++
console.log(fail ? `${fail} failed` : 'all passed')
process.exit(fail ? 1 : 0)
