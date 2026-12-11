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

// Shapes a DB row (+ its images) into what the UI expects.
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
export async function imagesFor(db, ids) {
  const map = new Map(ids.map((id) => [id, []]))
  if (!ids.length) return map
  const { results } = await db
    .prepare(
      `SELECT * FROM product_images WHERE product_id IN (${ids.map(() => '?').join(',')})
       ORDER BY product_id, sort_order, id`,
    )
    .bind(...ids)
    .all()
  for (const im of results) map.get(im.product_id)?.push(im)
  return map
}
