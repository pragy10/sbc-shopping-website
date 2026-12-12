import { json, error, PRODUCT_SELECT, imagesFor, shapeProduct, readProductInput } from '../../../_lib/util.js'
import { createProduct } from '../../../_lib/products.js'
import { readVideos, insertVideos } from '../../../_lib/videos.js'

// GET /api/admin/products: every product, including hidden ones.
// AI drafts waiting for review are listed separately (/api/admin/drafts).
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `${PRODUCT_SELECT} WHERE p.review_status IS NULL ORDER BY p.sort_order, p.id DESC`,
  ).all()
  const imgs = await imagesFor(env.DB, results.map((p) => p.id))
  return json({ products: results.map((p) => shapeProduct(p, imgs.get(p.id), { admin: true })) })
}

// POST /api/admin/products: create a product. New products go to the top of the list.
export async function onRequestPost({ request, env }) {
  let body
  try {
    body = await request.json()
  } catch {
    return error(400, 'Bad request')
  }
  const { value: p, error: msg } = readProductInput(body)
  if (msg) return error(400, msg)
  if (!p.images.length) return error(400, 'Add at least one photo')

  // Safe to retry: the phone sends the same client_ref again if it never saw the reply.
  const clientRef = /^[a-z0-9-]{8,64}$/.test(String(body.client_ref || '')) ? String(body.client_ref) : null
  if (clientRef) {
    const done = await env.DB.prepare('SELECT id, code, slug FROM products WHERE client_ref = ?').bind(clientRef).first()
    if (done) return json({ ...done, repeat: true }, { status: 200 })
  }
  const { value: videos, error: vErr } = readVideos(body.videos)
  if (vErr) return error(400, vErr)
  const created = await createProduct(env, p, { client_ref: clientRef })
  if (videos.length) await env.DB.batch(insertVideos(env.DB, created.id, videos))
  return json(created, { status: 201 })
}
