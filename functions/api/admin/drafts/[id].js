import { json, error, slugify } from '../../../_lib/util.js'

// POST /api/admin/drafts/:id { name?, price?, category_id? }: approve a draft and publish it.
export async function onRequestPost({ request, env, params }) {
  const id = Number(params.id)
  const row = await env.DB.prepare("SELECT * FROM products WHERE id = ? AND review_status = 'pending'").bind(id).first()
  if (!row) return error(404, 'This draft is no longer waiting for review')
  const body = await request.json().catch(() => ({}))

  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : row.name
  const price =
    body.price !== undefined && body.price !== ''
      ? Math.round(Number(String(body.price).replace(/[₹,\s]/g, '')) * 100) / 100
      : row.price
  const categoryId = body.category_id !== undefined ? Number(body.category_id) || null : row.category_id
  if (!name) return error(400, 'Name is required')
  if (!Number.isFinite(price) || price <= 0) return error(400, 'Enter a price before approving')

  const slug = `${slugify(name)}-${row.code.toLowerCase()}`
  await env.DB.prepare(
    `UPDATE products SET name=?, slug=?, price=?, category_id=?, status='active', review_status=NULL,
       updated_at=unixepoch() WHERE id=?`,
  )
    .bind(name, slug, price, categoryId, id)
    .run()
  return json({ ok: true, slug })
}
