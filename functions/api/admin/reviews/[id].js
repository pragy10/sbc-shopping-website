import { json, error } from '../../../_lib/util.js'
import { readReviewInput } from '../../../_lib/reviews.js'
import { photos } from '../../../_lib/photos.js'

const load = (env, id) => env.DB.prepare('SELECT * FROM reviews WHERE id = ?').bind(id).first()
const keysOf = (r) => [r.photo_key, r.thumb_key].filter(Boolean)

// PUT: full review, or just { visible } to show/hide it.
export async function onRequestPut({ request, env, params }) {
  const id = Number(params.id)
  const old = await load(env, id)
  if (!old) return error(404, 'Not found')
  const body = await request.json().catch(() => ({}))
  if (Object.keys(body).length === 1 && 'visible' in body) {
    await env.DB.prepare('UPDATE reviews SET visible = ? WHERE id = ?').bind(body.visible ? 1 : 0, id).run()
    return json({ ok: true })
  }
  const { value: r, error: msg } = readReviewInput(body)
  if (msg) return error(400, msg)
  await env.DB.prepare('UPDATE reviews SET name=?, place=?, rating=?, text=?, photo_key=?, thumb_key=?, visible=? WHERE id=?')
    .bind(r.name, r.place, r.rating, r.text, r.photo_key, r.thumb_key, r.visible, id)
    .run()
  const kept = new Set(keysOf(r))
  const removed = keysOf(old).filter((k) => !kept.has(k))
  if (removed.length) await photos(env).delete(removed)
  return json({ ok: true })
}

export async function onRequestDelete({ env, params }) {
  const id = Number(params.id)
  const old = await load(env, id)
  if (!old) return error(404, 'Not found')
  await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run()
  if (keysOf(old).length) await photos(env).delete(keysOf(old))
  return json({ ok: true })
}
