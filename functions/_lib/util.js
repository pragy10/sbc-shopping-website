// Shared helpers for Pages Functions.

export const json = (data, init = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...(init.headers || {}) },
  })

export const error = (status, message) => json({ error: message }, { status })

export const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item'

export const formatCode = (n) => `SBC-${String(n).padStart(3, '0')}`

// Product URLs look like /product/rose-kundan-necklace-sbc-014.
// We look products up by the code at the end, so renaming a product never breaks old links.
export const codeFromSlug = (slug) => {
  const m = String(slug).match(/(sbc-\d+)$/i)
  return m ? m[1].toUpperCase() : null
}

export const imgUrl = (key) => (key ? `/img/${key}` : null)

// Prices can have paise (e.g. 878.5 from an O code). Kept to 2 decimals, never rounded to rupees.
const toPrice = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Math.round(Number(String(v).replace(/[₹,\s]/g, '')) * 100) / 100
  return Number.isFinite(n) && n >= 0 ? n : NaN
}

// Validates and normalises a product payload from the admin form.
export function readProductInput(body) {
  const name = String(body.name || '').trim()
  const price = toPrice(body.price)
  const compare = toPrice(body.compare_price)
  if (!name) return { error: 'Name is required' }
  if (name.length > 120) return { error: 'Name is too long' }
  if (price === null || Number.isNaN(price)) return { error: 'Price must be a number' }
  if (Number.isNaN(compare)) return { error: 'Original price must be a number' }
  const status = ['active', 'hidden', 'soldout'].includes(body.status) ? body.status : 'active'
  // Discount: blank by default. 'amount' = ₹ off, 'percent' = % off.
  let discountType = ['amount', 'percent'].includes(body.discount_type) ? body.discount_type : null
  let discountValue = discountType ? toPrice(body.discount_value) : null
  if (discountType && (discountValue === null || discountValue === 0)) discountType = discountValue = null
  if (Number.isNaN(discountValue)) return { error: 'Discount must be a number' }
  if (discountType === 'percent' && discountValue >= 100) return { error: 'Discount % must be less than 100' }
  if (discountType === 'amount' && discountValue >= price) return { error: 'Discount must be less than the price' }
  const text = (v, max) => String(v ?? '').trim().slice(0, max)
  const images = Array.isArray(body.images) ? body.images.slice(0, 12) : []
  for (const im of images) {
    if (!validKey(im.key) || !validKey(im.thumb_key)) return { error: 'Invalid photo' }
  }
  return {
    value: {
      name,
      price,
      compare_price: compare && compare > price ? compare : null,
      discount_type: discountType,
      discount_value: discountValue,
      category_id: body.category_id ? Number(body.category_id) || null : null,
      code_group_id: body.code_group_id ? Number(body.code_group_id) || null : null,
      supplier_ref: text(body.supplier_ref, 60),
      description: text(body.description, 4000),
      material: text(body.material, 300),
      care: text(body.care, 1000),
      delivery_days: text(body.delivery_days, 100),
      status,
      images,
    },
  }
}

const safeJson = (s) => {
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}

export const validKey = (k) => typeof k === 'string' && /^p\/[a-z0-9-]{36}(-t)?\.jpg$/.test(k)

const round2 = (n) => Math.round(n * 100) / 100

// Price after discount, and a short label like "10% off" or "₹150 off".
export function applyDiscount(price, type, value) {
  const v = Number(value)
  if (!type || !(v > 0)) return { final: price, label: null }
  if (type === 'percent') return { final: round2(price * (1 - v / 100)), label: `${v}% off` }
  const off = Math.min(v, price)
  return { final: round2(price - off), label: `₹${off.toLocaleString('en-IN', { maximumFractionDigits: 2 })} off` }
}

// Shapes a DB row (+ its images) into what the UI expects.
// For shoppers, `price` is what they pay (after any discount) and `was_price` is shown crossed out.
// The admin gets the base price plus the discount fields, so they can be edited.
// Public responses leave out admin-only fields and codes that are hidden from shoppers.
export function shapeProduct(row, images = [], { admin = false } = {}) {
  // A hidden code still sets the shipping charge; shoppers just don't see its name.
  const showCode = row.code_group_id && (admin || row.cg_public)
  const out = {
    id: row.id,
    code: row.code,
    slug: row.slug,
    name: row.name,
    price: row.price,
    compare_price: row.compare_price,
    was_price: null,
    discount_label: null,
    category_id: row.category_id,
    category_slug: row.category_slug ?? null,
    category_name: row.category_name ?? null,
    code_group_id: showCode ? row.code_group_id : null,
    group: row.code_group_id
      ? {
          code: showCode ? row.cg_code : null,
          name: showCode ? row.cg_name : null,
          shipping_charge: row.cg_shipping_charge,
        }
      : null,
    description: row.description,
    material: row.material,
    care: row.care,
    delivery_days: row.delivery_days,
    status: row.status,
    sort_order: row.sort_order,
    created_at: row.created_at,
    images: images.map((im) => ({
      id: im.id,
      key: im.key,
      thumb_key: im.thumb_key,
      url: imgUrl(im.key),
      thumb: imgUrl(im.thumb_key),
      width: im.width,
      height: im.height,
    })),
  }
  const d = applyDiscount(row.price, row.discount_type, row.discount_value)
  if (admin) {
    out.discount_type = row.discount_type ?? null
    out.discount_value = row.discount_value ?? null
    out.final_price = d.final
    out.discount_label = d.label
  } else {
    out.price = d.final
    out.was_price = d.label ? row.price : row.compare_price > d.final ? row.compare_price : null
    out.discount_label = d.label
  }
  if (admin) {
    out.supplier_ref = row.supplier_ref
    out.review_status = row.review_status ?? null
    out.ai_text = row.ai_text ?? null
    out.price_breakdown = row.price_breakdown ? safeJson(row.price_breakdown) : null
  }
  return out
}

export const PRODUCT_SELECT = `
  SELECT p.*, c.slug AS category_slug, c.name AS category_name,
    g.code AS cg_code, g.name AS cg_name, g.shipping_charge AS cg_shipping_charge, g.public AS cg_public
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN code_groups g ON g.id = p.code_group_id`

// Loads images for many products in one query and groups them by product id.
// D1 allows at most 100 bound values per query, so long id lists are split into chunks.
export const chunk = (list, size = 90) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

// Runs `SELECT … WHERE <col> IN (…)` for any number of ids, in chunks, as one batch.
export async function selectIn(db, sql, ids) {
  if (!ids.length) return []
  const res = await db.batch(chunk(ids).map((part) => db.prepare(sql.replace('(?)', `(${part.map(() => '?').join(',')})`)).bind(...part)))
  return res.flatMap((r) => r.results)
}

export async function imagesFor(db, ids) {
  const map = new Map(ids.map((id) => [id, []]))
  if (!ids.length) return map
  const results = await selectIn(db, 'SELECT * FROM product_images WHERE product_id IN (?) ORDER BY product_id, sort_order, id', ids)
  for (const im of results) map.get(im.product_id)?.push(im)
  return map
}
