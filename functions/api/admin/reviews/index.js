import { json, error, imgUrl } from '../../../_lib/util.js'
import { readReviewInput } from '../../../_lib/reviews.js'

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM reviews ORDER BY sort_order, id DESC').all()
  return json({ reviews: results.map((r) => ({ ...r, photo: imgUrl(r.photo_key), thumb: imgUrl(r.thumb_key) })) })
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const { value: r, error: msg } = readReviewInput(body)
  if (msg) return error(400, msg)
  const { m } = await env.DB.prepare('SELECT COALESCE(MIN(sort_order), 0) AS m FROM reviews').first()
  const row = await env.DB.prepare(
    'INSERT INTO reviews (name, place, rating, text, photo_key, thumb_key, visible, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(r.name, r.place, r.rating, r.text, r.photo_key, r.thumb_key, r.visible, m - 1)
    .first()
  return json({ id: row.id }, { status: 201 })
}
