import { json, error, slugify } from '../../../_lib/util.js'

// POST /api/admin/drafts/approve { items: [{ id, name, price, category_id }] }
// Publishes the drafts the seller ticked, with the names/prices shown on screen.
// Each one is checked on its own: good ones go live, problem ones are reported back.
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const items = Array.isArray(body.items) ? body.items.slice(0, 100) : []
  if (!items.length) return error(400, 'Pick at least one draft')

  const approved = []
  const failed = []
  const stmts = []
  for (const it of items) {
    const id = Number(it.id)
    const row = await env.DB.prepare("SELECT id, code, name, price, category_id FROM products WHERE id = ? AND review_status = 'pending'")
      .bind(id)
      .first()
    if (!row) {
      failed.push({ id, error: 'Already approved or deleted' })
      continue
    }
    const name = it.name !== undefined ? String(it.name).trim().slice(0, 120) : row.name
    const price =
      it.price !== undefined && it.price !== '' ? Math.round(Number(String(it.price).replace(/[₹,\s]/g, '')) * 100) / 100 : row.price
    const categoryId = it.category_id !== undefined ? Number(it.category_id) || null : row.category_id
    if (!name) {
      failed.push({ id, error: 'Needs a name' })
      continue
    }
    if (!Number.isFinite(price) || price <= 0) {
      failed.push({ id, error: 'Needs a price' })
      continue
    }
    stmts.push(
      env.DB.prepare(
        `UPDATE products SET name=?, slug=?, price=?, category_id=?, status='active', review_status=NULL,
           updated_at=unixepoch() WHERE id=? AND review_status='pending'`,
      ).bind(name, `${slugify(name)}-${row.code.toLowerCase()}`, price, categoryId, id),
    )
    approved.push(id)
  }
  if (stmts.length) await env.DB.batch(stmts)
  return json({ ok: true, approved, failed })
}
