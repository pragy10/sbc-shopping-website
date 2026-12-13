import { error } from './util.js'

export const CODE_FIELDS =
  'id, code, name, shipping_charge, admin_note, public, sort_order, price_multiplier, price_drop_first, price_drop_last, price_digits, price_prefix, price_number_label, price_rule_text'
export const PUBLIC_CODE_FIELDS = 'id, code, name, shipping_charge'

// Validates a code from the admin form. Each code has a shipping charge and,
// optionally, a price rule used to read prices off coded supplier photos.
export function readCodeInput(body) {
  const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '')
  if (!code) return { error: error(400, 'Code is required, e.g. LC') }
  if (!/^[A-Z0-9-]{1,12}$/.test(code)) return { error: error(400, 'Use only letters and numbers for the code, e.g. LC or P2') }
  const charge = Math.round(Number(body.shipping_charge || 0))
  if (!Number.isFinite(charge) || charge < 0) return { error: error(400, 'Shipping charge must be a number') }
  const text = (v, max) => String(v ?? '').trim().slice(0, max)
  const blank = (v) => v === null || v === undefined || v === ''
  const multiplier = blank(body.price_multiplier) ? null : Number(body.price_multiplier)
  if (multiplier !== null && !(Number.isFinite(multiplier) && multiplier > 0))
    return { error: error(400, 'Multiply by must be a number above 0') }
  const small = (v) => {
    const n = blank(v) ? 0 : Number(v)
    return Number.isInteger(n) && n >= 0 && n <= 8 ? n : NaN
  }
  const dropFirst = small(body.price_drop_first)
  const dropLast = small(body.price_drop_last)
  if (Number.isNaN(dropFirst) || Number.isNaN(dropLast)) return { error: error(400, 'Digits to drop must be 0 to 8') }
  const digits = blank(body.price_digits) ? null : Number(body.price_digits)
  if (digits !== null && !(Number.isInteger(digits) && digits > 0 && digits <= 12))
    return { error: error(400, 'Usual digit count must be 1 to 12') }
  const prefix = text(body.price_prefix, 6).replace(/\s+/g, '')
  if (prefix && !/^\d{1,6}$/.test(prefix)) return { error: error(400, 'Starts with must be digits, e.g. 10') }
  const label = text(body.price_number_label, 12).toUpperCase()
  if (label && !/^[A-Z][A-Z .]{0,11}$/.test(label)) return { error: error(400, 'Number label must be letters, e.g. NO') }
  return {
    value: {
      code,
      name: text(body.name, 60),
      shipping_charge: charge,
      admin_note: text(body.admin_note, 1000),
      public: body.public === false || body.public === 0 ? 0 : 1,
      price_multiplier: multiplier,
      price_drop_first: multiplier === null ? 0 : dropFirst,
      price_drop_last: multiplier === null ? 0 : dropLast,
      price_digits: multiplier === null ? null : digits,
      price_prefix: multiplier === null ? null : prefix || null,
      price_number_label: multiplier === null ? null : label || null,
      price_rule_text: text(body.price_rule_text, 500),
    },
  }
}
