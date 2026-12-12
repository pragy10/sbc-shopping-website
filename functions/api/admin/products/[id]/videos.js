import { json, error } from '../../../../_lib/util.js'
import { readVideos, MAX_VIDEOS, deleteVideos } from '../../../../_lib/videos.js'

// POST /api/admin/products/:id/videos { key, mime, size }: attach an uploaded video (e.g. from a review card).
// Attaching the same key twice does nothing, so retries are safe.
export async function onRequestPost({ request, env, params }) {
  const id = Number(params.id)
  const product = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(id).first()
  if (!product) return error(404, 'Product not found')
  const body = await request.json().catch(() => ({}))
  const { value, error: msg } = readVideos([body])
  if (msg) return error(400, msg)
  const v = value[0]
  const { results } = await env.DB.prepare('SELECT key FROM product_videos WHERE product_id = ?').bind(id).all()
  if (results.some((r) => r.key === v.key)) return json({ ok: true })
  if (results.length >= MAX_VIDEOS) return error(400, `Up to ${MAX_VIDEOS} videos per product`)
  await env.DB.prepare('INSERT INTO product_videos (product_id, key, mime, size, sort_order) VALUES (?, ?, ?, ?, ?)')
    .bind(id, v.key, v.mime, v.size, results.length)
    .run()
  return json({ ok: true }, { status: 201 })
}

// DELETE /api/admin/products/:id/videos?key=v/…: remove a video from the product and storage.
export async function onRequestDelete({ request, env, params }) {
  const id = Number(params.id)
  const key = new URL(request.url).searchParams.get('key') || ''
  const res = await env.DB.prepare('DELETE FROM product_videos WHERE product_id = ? AND key = ?').bind(id, key).run()
  if (res.meta?.changes) await deleteVideos(env, [key])
  return json({ ok: true })
}
