import { json, imgUrl } from '../_lib/util.js'

// GET /api/reviews: visible customer reviews for the shop's Reviews page.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    'SELECT id, name, place, rating, text, photo_key, thumb_key, created_at FROM reviews WHERE visible = 1 ORDER BY sort_order, id DESC',
  ).all()
  const reviews = results.map((r) => ({ ...r, photo: imgUrl(r.photo_key), thumb: imgUrl(r.thumb_key) }))
  const avg = reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : null
  return json({ reviews, average: avg, count: reviews.length }, { headers: { 'cache-control': 'no-cache' } })
}
