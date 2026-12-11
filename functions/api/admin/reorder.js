import { json, error } from '../../_lib/util.js'

// POST /api/admin/reorder { ids: [3, 1, 2, ...] } sets the shop order.
export async function onRequestPost({ request, env }) {
  let body
  try {
    body = await request.json()
  } catch {
    return error(400, 'Bad request')
  }
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : []
  if (!ids.length) return error(400, 'No products')
  await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE products SET sort_order = ? WHERE id = ?').bind(i, id)))
  return json({ ok: true })
}
