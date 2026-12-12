import { slugify, formatCode } from './util.js'

// Inserts a product (already validated) with its photos. Returns { id, code, slug }.
// New products go to the top of the list. `review` holds AI draft fields.
export async function createProduct(env, p, review = {}) {
  const seq = await env.DB.prepare(
    "UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'next_code' RETURNING value",
  ).first()
  const code = formatCode(Number(seq.value) - 1)
  const slug = `${slugify(p.name)}-${code.toLowerCase()}`
  const { m } = await env.DB.prepare('SELECT COALESCE(MIN(sort_order), 0) AS m FROM products').first()

  const row = await env.DB.prepare(
    `INSERT INTO products (code, slug, name, price, compare_price, category_id, code_group_id, supplier_ref, description, material, care, delivery_days, status, sort_order, review_status, ai_text, price_breakdown, discount_type, discount_value, client_ref)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(
      code, slug, p.name, p.price, p.compare_price ?? null, p.category_id ?? null, p.code_group_id ?? null, p.supplier_ref ?? '',
      p.description ?? '', p.material ?? '', p.care ?? '', p.delivery_days ?? '', p.status, m - 1,
      review.review_status ?? null, review.ai_text ?? null, review.price_breakdown ? JSON.stringify(review.price_breakdown) : null,
      p.discount_type ?? null, p.discount_value ?? null, review.client_ref ?? null,
    )
    .first()

  await env.DB.batch(
    p.images.map((im, i) =>
      env.DB.prepare(
        'INSERT INTO product_images (product_id, key, thumb_key, width, height, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(row.id, im.key, im.thumb_key, im.width || null, im.height || null, i),
    ),
  )
  return { id: row.id, code, slug }
}
