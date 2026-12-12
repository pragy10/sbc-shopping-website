import { json, error } from '../../../_lib/util.js'
import { photos } from '../../../_lib/photos.js'
import { deleteVideos } from '../../../_lib/videos.js'

// POST /api/admin/products/bulk: one change for many products at once.
//   { action: 'category', ids, category_id }   ('' or null = no category)
//   { action: 'status', ids, status }          active | soldout | hidden
//   { action: 'delete', ids }                  also deletes their photos and videos
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number).filter((n) => n > 0))].slice(0, 90)
  if (!ids.length) return error(400, 'Pick at least one product')
  const ph = ids.map(() => '?').join(',')

  if (body.action === 'category') {
    const categoryId = Number(body.category_id) || null
    if (categoryId && !(await env.DB.prepare('SELECT id FROM categories WHERE id = ?').bind(categoryId).first())) {
      return error(400, 'That category no longer exists')
    }
    const res = await env.DB.prepare(`UPDATE products SET category_id = ?, updated_at = unixepoch() WHERE id IN (${ph})`)
      .bind(categoryId, ...ids)
      .run()
    return json({ ok: true, updated: res.meta?.changes ?? 0 })
  }

  if (body.action === 'status') {
    if (!['active', 'soldout', 'hidden'].includes(body.status)) return error(400, 'Unknown status')
    // Drafts waiting for review stay hidden until approved.
    const res = await env.DB.prepare(`UPDATE products SET status = ?, updated_at = unixepoch() WHERE id IN (${ph}) AND review_status IS NULL`)
      .bind(body.status, ...ids)
      .run()
    return json({ ok: true, updated: res.meta?.changes ?? 0 })
  }

  if (body.action === 'delete') {
    const [imgs, vids] = await env.DB.batch([
      env.DB.prepare(`SELECT key, thumb_key FROM product_images WHERE product_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`SELECT key FROM product_videos WHERE product_id IN (${ph})`).bind(...ids),
    ])
    const [, , del] = await env.DB.batch([
      env.DB.prepare(`DELETE FROM product_images WHERE product_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM product_videos WHERE product_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM products WHERE id IN (${ph})`).bind(...ids),
    ])
    const picKeys = imgs.results.flatMap((r) => [r.key, r.thumb_key]).filter(Boolean)
    if (picKeys.length) await photos(env).delete(picKeys)
    await deleteVideos(env, vids.results.map((r) => r.key))
    return json({ ok: true, deleted: del.meta?.changes ?? 0 })
  }

  return error(400, 'Unknown action')
}
