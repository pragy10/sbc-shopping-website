// Works out a price from the supplier code printed on a photo.
// The AI only reads the text; these rules (stored on each code in the admin) do the maths,
// so prices are exact and every price comes with a step-by-step breakdown.
//
// A rule: take the digits after the code, drop `drop_first` digits from the start and
// `drop_last` from the end, then multiply by `multiplier`. No rounding.
//   PC 905      → ×2                 = 1810
//   Lc:1016020  → drop 2+2 → 160 ×10 = 1600
//   Dp 813507   → drop 1+1 → 1350    = 1350
//   SSG102500   → drop 2   → 2500    = 2500
//   O 250       → ×3.5               = 875
//   SBR 101500  → after "10" → 1500   = 1500   (price_prefix)
//   Labella … D NO 4567 … NO 123 → uses NO 123 → ×4.5 = 553.5   (price_number_label)

export const DEFAULT_RULES = [
  { code: 'PC', multiplier: 2, drop_first: 0, drop_last: 0, digits: null },
  { code: 'LC', multiplier: 10, drop_first: 2, drop_last: 2, digits: 7 },
  { code: 'DP', multiplier: 1, drop_first: 1, drop_last: 1, digits: 6 },
  { code: 'SSG', multiplier: 1, drop_first: 2, drop_last: 0, digits: 6 },
  { code: 'O', multiplier: 3.5, drop_first: 0, drop_last: 0, digits: null },
  { code: 'ANI', multiplier: 2, drop_first: 0, drop_last: 0, digits: null },
  { code: 'LABELLA', multiplier: 4.5, drop_first: 0, drop_last: 0, digits: null, number_label: 'NO' },
  { code: 'SBR', multiplier: 1, drop_first: 0, drop_last: 0, digits: null, prefix: '10' },
  { code: 'RC', multiplier: 4, drop_first: 0, drop_last: 0, digits: null },
  { code: 'AK', multiplier: 1, drop_first: 0, drop_last: 0, digits: null, prefix: '10' },
  { code: 'RS', multiplier: 10, drop_first: 0, drop_last: 0, digits: null },
]

// Rupees with paise only when needed: 1810 → ₹1,810, 878.5 → ₹878.50
export const inr = (n) => {
  const v = Number(n)
  const whole = Number.isInteger(v)
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`
}

// Avoids floating-point noise like 879.5000000001
const mul = (a, b) => Math.round(a * b * 100) / 100

// "SSG" → matches "SSG", "S S G", "ssg"; codes must not be glued to other letters.
function codePattern(code) {
  const letters = code
    .split('')
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s*')
  return new RegExp(`(?:^|[^A-Za-z0-9])(${letters})\\s*[:.\\-#]?\\s*(\\d{2,12})(?!\\d)`, 'i')
}

export function rulesFromCodes(codes) {
  return codes
    .filter((c) => c.price_multiplier !== null && c.price_multiplier !== undefined && c.price_multiplier !== '')
    .map((c) => ({
      code: c.code,
      id: c.id,
      multiplier: Number(c.price_multiplier),
      drop_first: Number(c.price_drop_first || 0),
      drop_last: Number(c.price_drop_last || 0),
      digits: c.price_digits ? Number(c.price_digits) : null,
      prefix: c.price_prefix || null,
      number_label: c.price_number_label || null,
    }))
}

export function applyRule(rule, digits) {
  const steps = []
  const warnings = []
  let core = digits
  if (rule.prefix) {
    if (digits.startsWith(rule.prefix) && digits.length > rule.prefix.length) {
      core = digits.slice(rule.prefix.length)
      steps.push(`${digits} → after "${rule.prefix}" → ${core}`)
    } else {
      warnings.push(`${rule.code} numbers usually start with ${rule.prefix}; this one is ${digits}, so the whole number was used`)
    }
    digits = core
  }
  if (rule.drop_first || rule.drop_last) {
    core = digits.slice(rule.drop_first, digits.length - rule.drop_last)
    const dropped = []
    if (rule.drop_first) dropped.push(`first ${rule.drop_first} ("${digits.slice(0, rule.drop_first)}")`)
    if (rule.drop_last) dropped.push(`last ${rule.drop_last} ("${digits.slice(digits.length - rule.drop_last)}")`)
    steps.push(`${digits} → drop ${dropped.join(' and ')} → ${core || '(nothing left)'}`)
  }
  const base = Number(core)
  const price = core ? mul(base, rule.multiplier) : 0
  steps.push(rule.multiplier === 1 ? `price = ${inr(price)}` : `${core} × ${rule.multiplier} = ${inr(price)}`)
  return { price, steps, warnings }
}

const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Finds the number after a label like "NO", skipping look-alikes with a letter in front
// (Labella photos also show "D NO 4567", which is not the price).
function numberAfterLabel(flat, label) {
  const lab = label.split('').map(esc).join('\\s*')
  const re = new RegExp(`(?:^|[^A-Za-z0-9])((?:[A-Za-z]\\.?\\s*)?)${lab}\\s*[:.\\-#]?\\s*(\\d{1,12})(?!\\d)`, 'gi')
  for (const m of flat.matchAll(re)) {
    if (!m[1]) return { matched: m[0].replace(/^[^A-Za-z0-9]/, '').trim(), digits: m[2] }
  }
  return null
}

const wordPattern = (code) => new RegExp(`(?:^|[^A-Za-z0-9])${code.split('').map(esc).join('\\s*')}(?![A-Za-z])`, 'i')

function result(rule, matched, digits, extraWarnings = []) {
  const { price, steps, warnings } = applyRule(rule, digits)
  if (rule.number_label) steps.unshift(`${rule.code}: price number is the one after "${rule.number_label}" (${matched})`)
  if (rule.digits && digits.length !== rule.digits) warnings.push(`${rule.code} codes usually have ${rule.digits} digits; this one has ${digits.length}`)
  if (!(price > 0)) warnings.push('Price came out as zero')
  warnings.push(...extraWarnings)
  return {
    status: warnings.length ? 'check' : 'ready',
    code: rule.code,
    code_group_id: rule.id ?? null,
    matched,
    digits,
    price,
    steps,
    warnings,
  }
}

// status: 'ready' (confident) | 'check' (found, but something looks unusual) | 'none' (no code → manual)
export function priceFromText(text, rules = DEFAULT_RULES) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  const labelled = rules.filter((r) => r.number_label)
  // 1. Codes whose price sits after a label (e.g. Labella → "NO 123"), when the code's name is on the photo.
  for (const rule of labelled) {
    if (!wordPattern(rule.code).test(flat)) continue
    const hit = numberAfterLabel(flat, rule.number_label)
    if (hit) return result(rule, hit.matched, hit.digits)
  }
  // 2. Normal codes: the number right after the code. Longer codes first, so "SSG" isn't mistaken for something shorter.
  const ordered = rules.filter((r) => !r.number_label).sort((a, b) => b.code.length - a.code.length)
  for (const rule of ordered) {
    const m = flat.match(codePattern(rule.code))
    if (m) return result(rule, m[0].replace(/^[^A-Za-z0-9]/, '').trim(), m[2])
  }
  // 3. A labelled number without the code's name (e.g. "D NO 4567 … NO 123" but no "Labella"): probably that code, but check.
  for (const rule of labelled) {
    const hit = numberAfterLabel(flat, rule.number_label)
    if (hit) return result(rule, hit.matched, hit.digits, [`"${rule.code}" wasn't seen on the photo; guessed from "${hit.matched}"`])
  }
  return {
    status: 'none',
    code: null,
    code_group_id: null,
    price: null,
    steps: ['No code found on the photo. Type the price by hand.'],
    warnings: [],
  }
}

// Suggests a product name from the photo text, leaving out the code itself.
export function suggestName(text, matched) {
  const lines = String(text || '')
    .split(/\n+/)
    .map((l) => (matched ? l.replace(matched, '') : l).replace(/[*_#]/g, '').trim())
    .filter((l) => l.length > 2 && /[a-z]/i.test(l) && !/^\d+$/.test(l))
  if (!lines.length) return ''
  const name = lines
    .slice(0, 2)
    .join(' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return name.slice(0, 80)
}
