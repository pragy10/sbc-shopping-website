import { json, error, PRODUCT_SELECT, imagesFor, shapeProduct, codeFromSlug } from '../../_lib/util.js'
import { videosFor } from '../../_lib/videos.js'

export async function loadPublicProduct(env, slug) {
  const code = codeFromSlug(slug)
  if (!code) return null
  const row = await env.DB.prepare(`${PRODUCT_SELECT} WHERE p.code = ? AND p.status IN ('active','soldout')`)
    .bind(code)
    .first()
  if (!row) return null
  const [imgs, vids] = await Promise.all([imagesFor(env.DB, [row.id]), videosFor(env.DB, [row.id])])
  return { ...shapeProduct(row, imgs.get(row.id)), videos: vids.get(row.id) }
}

// GET /api/products/:slug
export async function onRequestGet({ env, params }) {
  const product = await loadPublicProduct(env, params.slug)
  if (!product) return error(404, 'Not found')
  return json({ product, whatsapp: env.WHATSAPP_NUMBER }, { headers: { 'cache-control': 'no-cache' } })
}
