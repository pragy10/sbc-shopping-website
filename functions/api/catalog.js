import { json, PRODUCT_SELECT, imagesFor, shapeProduct } from '../_lib/util.js'
import { PUBLIC_CODE_FIELDS } from '../_lib/codes.js'

// GET /api/catalog: everything the shop needs in one small request
// (categories + all visible products with their photos). The catalog is small,
// so filtering and sorting happen in the browser.
export async function onRequestGet({ env }) {
  const [cats, prods, codes] = await env.DB.batch([
    env.DB.prepare('SELECT id, slug, name FROM categories ORDER BY sort_order, name'),
    env.DB.prepare(`${PRODUCT_SELECT} WHERE p.status IN ('active','soldout') ORDER BY p.sort_order, p.id DESC`),
    env.DB.prepare(`SELECT ${PUBLIC_CODE_FIELDS} FROM code_groups WHERE public = 1 ORDER BY sort_order, code`),
  ])
  const imgs = await imagesFor(env.DB, prods.results.map((p) => p.id))
  const products = prods.results.map((p) => {
    const shaped = shapeProduct(p, imgs.get(p.id))
    // The grid only needs the first two photos; the product page loads the rest.
    shaped.images = shaped.images.slice(0, 2)
    delete shaped.care
    return shaped
  })
  return json(
    { categories: cats.results, codes: codes.results, products, whatsapp: env.WHATSAPP_NUMBER },
    { headers: { 'cache-control': 'no-cache' } },
  )
}
