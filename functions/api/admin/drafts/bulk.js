import { json, error } from '../../../_lib/util.js'
import { photos } from '../../../_lib/photos.js'
import { deleteVideos } from '../../../_lib/videos.js'

// POST /api/admin/drafts/bulk { action: 'delete', ids: [...] }
// Deletes the drafts and their photos/videos. Only drafts still waiting for review are touched.
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number).filter((n) => n > 0))].slice(0, 90)
  if (!ids.length) return error(400, 'Pick at least one draft')
  const ph = ids.map(() => '?').join(',')
  const pending = `id IN (${ph}) AND review_status = 'pending'`

  if (body.action === 'delete') {
    const { results: rows } = await env.DB.prepare(`SELECT id FROM products WHERE ${pending}`).bind(...ids).all()
    const found = rows.map((r) => r.id)
    if (!found.length) return json({ ok: true, deleted: [] })
    const fph = found.map(() => '?').join(',')
    const [imgs, vids] = await env.DB.batch([
      env.DB.prepare(`SELECT key, thumb_key FROM product_images WHERE product_id IN (${fph})`).bind(...found),
      env.DB.prepare(`SELECT key FROM product_videos WHERE product_id IN (${fph})`).bind(...found),
    ])
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM product_images WHERE product_id IN (${fph})`).bind(...found),
      env.DB.prepare(`DELETE FROM product_videos WHERE product_id IN (${fph})`).bind(...found),
      env.DB.prepare(`DELETE FROM products WHERE id IN (${fph})`).bind(...found),
    ])
    const picKeys = imgs.results.flatMap((r) => [r.key, r.thumb_key]).filter(Boolean)
    if (picKeys.length) await photos(env).delete(picKeys)
    await deleteVideos(env, vids.results.map((r) => r.key))
    return json({ ok: true, deleted: found })
  }

  return error(400, 'Unknown action')
}
