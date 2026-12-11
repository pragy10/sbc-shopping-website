import { photos } from '../../../_lib/photos.js'
import { json, error, PRODUCT_SELECT, imagesFor, shapeProduct, readProductInput, slugify } from '../../../_lib/util.js'

async function load(env, id) {
  const row = await env.DB.prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).bind(id).first()
  if (!row) return null
  const imgs = await imagesFor(env.DB, [row.id])
  return shapeProduct(row, imgs.get(row.id), { admin: true })
}

export async function onRequestGet({ env, params }) {
  const product = await load(env, Number(params.id))
  return product ? json({ product }) : error(404, 'Not found')
}

// PUT /api/admin/products/:id. Send the full product, or just { status } for quick hide/sold-out toggles.
// Saving the full form also takes an AI draft out of the review queue.
export async function onRequestPut({ request, env, params }) {
  const id = Number(params.id)
  const existing = await load(env, id)
  if (!existing) return error(404, 'Not found')
  let body
  try {
    body = await request.json()
  } catch {
    return error(400, 'Bad request')
  }

  if (Object.keys(body).length === 1 && 'status' in body) {
    if (!['active', 'hidden', 'soldout'].includes(body.status)) return error(400, 'Bad status')
    await env.DB.prepare('UPDATE products SET status = ?, updated_at = unixepoch() WHERE id = ?').bind(body.status, id).run()
    return json({ ok: true })
  }

  const { value: p, error: msg } = readProductInput(body)
  if (msg) return error(400, msg)
  if (!p.images.length) return error(400, 'Add at least one photo')
  const slug = `${slugify(p.name)}-${existing.code.toLowerCase()}`

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE products SET slug=?, name=?, price=?, compare_price=?, category_id=?, code_group_id=?, supplier_ref=?, description=?, material=?, care=?,
       delivery_days=?, status=?, review_status=NULL, updated_at=unixepoch() WHERE id=?`,
    ).bind(slug, p.name, p.price, p.compare_price, p.category_id, p.code_group_id, p.supplier_ref, p.description, p.material, p.care, p.delivery_days, p.status, id),
    env.DB.prepare('DELETE FROM product_images WHERE product_id = ?').bind(id),
    ...p.images.map((im, i) =>
      env.DB.prepare(
        'INSERT INTO product_images (product_id, key, thumb_key, width, height, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(id, im.key, im.thumb_key, im.width || null, im.height || null, i),
    ),
  ])

  // Remove photos that were taken off the product from storage.
  const kept = new Set(p.images.flatMap((im) => [im.key, im.thumb_key]))
  const removed = existing.images.flatMap((im) => [im.key, im.thumb_key]).filter((k) => !kept.has(k))
  if (removed.length) await photos(env).delete(removed)
  return json({ ok: true, slug })
}

export async function onRequestDelete({ env, params }) {
  const id = Number(params.id)
  const existing = await load(env, id)
  if (!existing) return error(404, 'Not found')
  await env.DB.batch([
    env.DB.prepare('DELETE FROM product_images WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id),
  ])
  const keys = existing.images.flatMap((im) => [im.key, im.thumb_key])
  if (keys.length) await photos(env).delete(keys)
  return json({ ok: true })
}
