import { photos } from '../../_lib/photos.js'
import { json, error, validKey, imgUrl } from '../../_lib/util.js'
import { validVideoKey, deleteVideos } from '../../_lib/videos.js'

const MAX_FULL = 4 * 1024 * 1024
const MAX_THUMB = 1024 * 1024
const isJpeg = (buf) => {
  const b = new Uint8Array(buf, 0, 3)
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
}

// POST /api/admin/upload (multipart: full, thumb, width, height)
// The phone compresses each photo to JPEG before upload, so files are small.
export async function onRequestPost({ request, env }) {
  let form
  try {
    form = await request.formData()
  } catch {
    return error(400, 'Bad upload')
  }
  const full = form.get('full')
  const thumb = form.get('thumb')
  if (!(full instanceof File) || !(thumb instanceof File)) return error(400, 'Missing photo')
  if (full.size > MAX_FULL || thumb.size > MAX_THUMB) return error(413, 'Photo too large')
  const [fullBuf, thumbBuf] = await Promise.all([full.arrayBuffer(), thumb.arrayBuffer()])
  if (!isJpeg(fullBuf) || !isJpeg(thumbBuf)) return error(400, 'Photo must be JPEG')

  // The phone sends its own id so a retried upload overwrites the same photo instead of making a copy.
  const given = String(form.get('id') || '')
  const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(given) ? given : crypto.randomUUID()
  const key = `p/${id}.jpg`
  const thumb_key = `p/${id}-t.jpg`
  const meta = { httpMetadata: { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' } }
  await Promise.all([photos(env).put(key, fullBuf, meta), photos(env).put(thumb_key, thumbBuf, meta)])
  const width = Number(form.get('width')) || null
  const height = Number(form.get('height')) || null
  return json({ key, thumb_key, width, height, url: imgUrl(key), thumb: imgUrl(thumb_key) }, { status: 201 })
}

// DELETE /api/admin/upload { keys: [...] } removes photos uploaded but never saved.
// Only deletes keys that no product uses.
export async function onRequestDelete({ request, env }) {
  let body
  try {
    body = await request.json()
  } catch {
    return error(400, 'Bad request')
  }
  const keys = (Array.isArray(body.keys) ? body.keys : []).filter((k) => validKey(k) || validVideoKey(k)).slice(0, 18) // D1 allows 100 bound values per query
  if (!keys.length) return json({ ok: true })
  const ph = keys.map(() => '?').join(',')
  const { results } = await env.DB.prepare(
    `SELECT key, thumb_key FROM product_images WHERE key IN (${ph}) OR thumb_key IN (${ph})
     UNION ALL SELECT photo_key, thumb_key FROM reviews WHERE photo_key IN (${ph}) OR thumb_key IN (${ph})
     UNION ALL SELECT key, key FROM product_videos WHERE key IN (${ph})`,
  )
    .bind(...keys, ...keys, ...keys, ...keys, ...keys)
    .all()
  const used = new Set(results.flatMap((r) => [r.key, r.thumb_key]))
  const orphans = keys.filter((k) => !used.has(k))
  const vids = orphans.filter(validVideoKey)
  const pics = orphans.filter((k) => !validVideoKey(k))
  if (pics.length) await photos(env).delete(pics)
  if (vids.length) await deleteVideos(env, vids)
  return json({ ok: true })
}
