import { photos } from '../../../_lib/photos.js'
import { json, error, PRODUCT_SELECT, imagesFor, shapeProduct, validKey } from '../../../_lib/util.js'
import { createProduct } from '../../../_lib/products.js'
import { readImage } from '../../../_lib/vision.js'
import { priceFromText, rulesFromCodes, suggestName, DEFAULT_RULES } from '../../../_lib/pricing.js'
import { logUsage } from '../../../_lib/ai-usage.js'
import { videosFor } from '../../../_lib/videos.js'

// GET /api/admin/drafts: AI drafts waiting for the seller to check.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `${PRODUCT_SELECT} WHERE p.review_status = 'pending' ORDER BY p.id`,
  ).all()
  const ids = results.map((p) => p.id)
  const [imgs, vids] = await Promise.all([imagesFor(env.DB, ids), videosFor(env.DB, ids)])
  return json({ drafts: results.map((p) => ({ ...shapeProduct(p, imgs.get(p.id), { admin: true }), videos: vids.get(p.id) })) })
}

// POST /api/admin/drafts { image: {key, thumb_key, width, height}, category_id? }
// The photo is already uploaded. The AI reads the code printed on it, the code's rule
// works out the price, and a hidden draft product is saved for the seller to review.
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null)
  const im = body?.image
  if (!im || !validKey(im.key) || !validKey(im.thumb_key)) return error(400, 'Missing photo')

  // Safe to retry: if this photo already became a draft (e.g. the reply was lost), return that draft.
  const clientRef = /^[a-z0-9-]{8,64}$/.test(String(body.client_ref || '')) ? String(body.client_ref) : null
  if (clientRef) {
    const done = await env.DB.prepare('SELECT id, code, slug, name, price_breakdown FROM products WHERE client_ref = ?').bind(clientRef).first()
    if (done) return json({ id: done.id, code: done.code, slug: done.slug, name: done.name, result: JSON.parse(done.price_breakdown || '{}'), repeat: true })
  }

  const obj = await photos(env).get(im.key)
  if (!obj) return error(404, 'Photo not found')
  const bytes = new Uint8Array(await obj.arrayBuffer())

  const { results: codes } = await env.DB.prepare('SELECT * FROM code_groups').all()
  const dbRules = rulesFromCodes(codes)
  const rules = dbRules.length ? dbRules : DEFAULT_RULES

  let text = ''
  let readError = null
  try {
    const out = await readImage(env, bytes)
    text = out.text
    await logUsage(env, out.usage)
  } catch (e) {
    readError = e.message || 'Could not read the photo'
  }

  const result = priceFromText(text, rules)
  if (readError) {
    result.status = 'none'
    result.warnings = [`The AI couldn't read this photo (${readError}). Type the price by hand.`]
  }
  // A rule from DEFAULT_RULES has no id; match it to a code by name.
  if (result.code && !result.code_group_id) {
    result.code_group_id = codes.find((c) => c.code === result.code)?.id ?? null
  }
  const rs = codes.find((c) => c.code === 'RS')
  const codeGroupId = result.code_group_id ?? (result.status === 'none' ? rs?.id ?? null : null)

  // Warn if this supplier item was added before.
  if (result.matched && codeGroupId) {
    const dup = await env.DB.prepare(
      'SELECT code, name FROM products WHERE code_group_id = ? AND supplier_ref = ? LIMIT 1',
    )
      .bind(codeGroupId, result.matched)
      .first()
    if (dup) {
      result.warnings.push(`Looks like a repeat: ${dup.code} (${dup.name}) has the same code ${result.matched}`)
      result.status = 'check'
    }
  }

  const name = suggestName(text, result.matched) || (result.matched ? `Design ${result.matched}` : 'New design')
  const categoryId = body.category_id ? Number(body.category_id) || null : null
  const created = await createProduct(
    env,
    {
      name,
      price: result.price ?? 0,
      category_id: categoryId,
      code_group_id: codeGroupId,
      supplier_ref: result.matched || '',
      status: 'hidden',
      images: [im],
    },
    { review_status: 'pending', ai_text: readError ? null : text, price_breakdown: result, client_ref: clientRef },
  )
  return json({ ...created, name, text, result }, { status: 201 })
}
