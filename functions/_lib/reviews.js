import { validKey } from './util.js'

export function readReviewInput(body) {
  const text = (v, max) => String(v ?? '').trim().slice(0, max)
  const name = text(body.name, 60)
  const review = text(body.text, 1500)
  if (!name) return { error: 'Add the customer’s name' }
  if (!review) return { error: 'Add what the customer said' }
  const rating = Math.round(Number(body.rating || 5))
  if (!(rating >= 1 && rating <= 5)) return { error: 'Rating must be 1 to 5 stars' }
  const photo = body.photo_key ? String(body.photo_key) : null
  const thumb = body.thumb_key ? String(body.thumb_key) : null
  if ((photo && !validKey(photo)) || (thumb && !validKey(thumb))) return { error: 'Invalid photo' }
  return {
    value: {
      name,
      place: text(body.place, 60),
      rating,
      text: review,
      photo_key: photo,
      thumb_key: photo ? thumb || photo : null,
      visible: body.visible === false || body.visible === 0 ? 0 : 1,
    },
  }
}
