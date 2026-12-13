// Turns a price rule written in plain words ("code number × 4", "after 10 the rest is the price")
// into the rule fields used by pricing.js. A free Llama text model on Workers AI does the reading;
// a simple word matcher is the backup when the AI is busy or unavailable.
// The AI only fills in the fields. Prices are always worked out by pricing.js, never by the AI.

import { applyRule } from './pricing.js'

export const RULE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
// Workers AI price for this model, in neurons per token (for the usage meter).
export const RULE_RATES = { in: 26668 / 1e6, out: 204805 / 1e6 }

const SYSTEM = `You convert a jewellery seller's description of a supplier price code into fields.
A supplier photo shows a code and a number, e.g. "RC 450". The price is worked out from that number.
Fields (JSON):
- multiplier: number to multiply by (1 if the number is the price as it is)
- drop_first: how many digits to remove from the start (0 if none)
- drop_last: how many digits to remove from the end (0 if none)
- prefix: digits the number always starts with that must be removed first, as a string (e.g. "10"), or null
- number_label: if the price number is NOT right after the code but after another label like "NO", that label, else null
- digits: how many digits the number usually has, or null if not said
- fits: false if the description needs anything these fields cannot do (dividing, adding, rounding, two numbers, tables...)
- explanation: one short sentence in simple English saying what will happen
Examples:
"code number into 4" -> {"multiplier":4,"drop_first":0,"drop_last":0,"prefix":null,"number_label":null,"digits":null,"fits":true}
"PC 905 means 905 x 2" -> {"multiplier":2,...,"fits":true}
"after the number 10 the remaining numbers is price" -> {"multiplier":1,"prefix":"10",...,"fits":true}
"drop first 2 and last 2 digits then multiply 10, 7 digits" -> {"multiplier":10,"drop_first":2,"drop_last":2,"digits":7,"fits":true}
"remove first and last digit" -> {"multiplier":1,"drop_first":1,"drop_last":1,"fits":true}
"code no starts with NO xxx not D NO, times 4.5" -> {"multiplier":4.5,"number_label":"NO","fits":true}
"price is number divided by 2 plus 50" -> {"fits":false,"explanation":"Dividing and adding aren't supported yet."}
Reply with only the JSON object.`

const SCHEMA = {
  type: 'object',
  properties: {
    multiplier: { type: ['number', 'null'] },
    drop_first: { type: 'integer' },
    drop_last: { type: 'integer' },
    prefix: { type: ['string', 'null'] },
    number_label: { type: ['string', 'null'] },
    digits: { type: ['integer', 'null'] },
    fits: { type: 'boolean' },
    explanation: { type: 'string' },
  },
  required: ['multiplier', 'drop_first', 'drop_last', 'prefix', 'number_label', 'digits', 'fits', 'explanation'],
}

const WORD_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }
const n = (v) => (v == null ? null : v === 'digit' ? 1 : WORD_NUM[String(v).toLowerCase()] ?? Number(v))

// Backup: understands the common ways of saying a rule.
export function ruleFromWordsSimple(text) {
  const t = ` ${String(text || '').replace(/[“”"']/g, '').toLowerCase()} `
  const out = { multiplier: null, drop_first: 0, drop_last: 0, prefix: null, number_label: null, digits: null, fits: true }
  let found = false
  const mult = t.match(/(?<![a-z])(?:[x×*]|into|times|multipl(?:y|ied)\s*(?:it\s*)?(?:by|with)?)\s*(\d+(?:\.\d+)?)/)
  if (mult) {
    out.multiplier = Number(mult[1])
    found = true
  }
  const prefix = t.match(/after\s+(?:the\s+)?(?:number|digits?|no\.?)?\s*(\d{1,6})\b/)
  if (prefix) {
    out.prefix = prefix[1]
    found = true
  }
  if (/first\s+and\s+last\s+digit/.test(t)) {
    out.drop_first = 1
    out.drop_last = 1
    found = true
  }
  const first = t.match(/(?:drop|remove|ignore|skip|cut)\s+(?:the\s+)?first\s+(\d|one|two|three|four|digit)/)
  const last = t.match(/last\s+(\d|one|two|three|four|digit)\s*(?:digits?)?/)
  if (first) {
    out.drop_first = n(first[1])
    found = true
  }
  if (last && /(?:drop|remove|ignore|skip|cut)/.test(t)) {
    out.drop_last = n(last[1])
    found = true
  }
  const label = t.match(/(?:number|no\.?)\s+after\s+([a-z.]{1,6})\b/) || t.match(/starts?\s+with\s+([a-z]{1,4})\s+(?:x+|\d)/)
  if (label && !/^\d/.test(label[1])) {
    out.number_label = label[1].toUpperCase().replace(/\.$/, '')
    found = true
  }
  const digits = t.match(/(\d{1,2})\s*digits?\b/)
  if (digits && !first && !last) out.digits = Number(digits[1])
  if (/divide|plus|minus|add\b|subtract|round/.test(t)) out.fits = false
  if (!found) return null
  if (out.multiplier == null) out.multiplier = 1
  return out
}

// Cleans whatever came back into safe, valid fields.
function clean(raw) {
  const int = (v, max) => {
    const x = Number(v)
    return Number.isInteger(x) && x >= 0 && x <= max ? x : 0
  }
  const mult = Number(raw?.multiplier)
  const prefix = raw?.prefix == null ? null : String(raw.prefix).replace(/\D/g, '').slice(0, 6) || null
  const label = raw?.number_label == null ? null : String(raw.number_label).toUpperCase().replace(/[^A-Z .]/g, '').trim().slice(0, 12) || null
  const digits = Number(raw?.digits)
  return {
    multiplier: Number.isFinite(mult) && mult > 0 && mult < 10000 ? mult : null,
    drop_first: int(raw?.drop_first, 8),
    drop_last: int(raw?.drop_last, 8),
    prefix,
    number_label: label,
    digits: Number.isInteger(digits) && digits > 0 && digits <= 12 ? digits : null,
    fits: raw?.fits !== false,
    explanation: String(raw?.explanation || '').slice(0, 240),
  }
}

function parseJson(text) {
  if (text && typeof text === 'object') return text
  const m = String(text || '').match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    return JSON.parse(m[0])
  } catch {
    return null
  }
}

// Worked examples so the seller can see the rule does what she meant.
export function examples(code, rule) {
  if (!rule.multiplier) return []
  const samples = rule.prefix ? [`${rule.prefix}1500`, `${rule.prefix}2250`] : rule.digits ? ['1'.padEnd(rule.digits, '5'), '2'.padEnd(rule.digits, '4')] : ['450', '1200']
  return samples.map((digits) => {
    const r = applyRule({ code, ...rule }, digits)
    return { input: `${rule.number_label || code} ${digits}`, price: r.price, steps: r.steps, warnings: r.warnings }
  })
}

export async function ruleFromWords(env, code, description) {
  const simple = ruleFromWordsSimple(description)
  let ai = null
  let usage = null
  let aiError = null
  if (env.AI) {
    try {
      const input = {
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: `Code: ${code || '(new code)'}\nRule: ${description}` },
        ],
        max_tokens: 200,
        temperature: 0,
      }
      let res
      try {
        res = await env.AI.run(RULE_MODEL, { ...input, response_format: { type: 'json_schema', json_schema: SCHEMA } })
      } catch {
        res = await env.AI.run(RULE_MODEL, input) // JSON mode not available: the prompt still asks for JSON
      }
      usage = res?.usage || null
      ai = parseJson(res?.response ?? res)
      if (!ai) aiError = 'The AI reply could not be read'
    } catch (e) {
      aiError = e.message || 'AI unavailable'
    }
  } else aiError = 'AI is not set up'

  const source = ai ? 'ai' : simple ? 'simple' : null
  if (!source) return { ok: false, usage, error: aiError ? `Couldn't understand that rule (${aiError}). Fill the boxes by hand.` : "Couldn't understand that rule. Fill the boxes by hand." }
  const rule = clean(ai || simple)
  const notes = []
  if (!ai) notes.push(`Filled in without the AI (${aiError}). Please double-check.`)
  if (ai && simple && simple.multiplier !== 1 && rule.multiplier !== simple.multiplier)
    notes.push(`The AI chose × ${rule.multiplier}, but your words mention × ${simple.multiplier}. Please check.`)
  if (!rule.fits) notes.push("Part of this rule can't be done by the price boxes yet. Ask your developer to add it.")
  if (!rule.multiplier) notes.push('No multiplier found, so the number is used as the price (× 1).')
  if (!rule.multiplier) rule.multiplier = 1
  return { ok: true, source, rule, notes, examples: examples(code || 'XX', rule), usage }
}
