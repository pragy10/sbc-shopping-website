import { json, error, slugify } from '../../../_lib/util.js'

export async function onRequestPut({ request, env, params }) {
  const body = await request.json().catch(() => ({}))
  const name = String(body.name || '').trim().slice(0, 40)
  if (!name) return error(400, 'Name is required')
  const slug = slugify(name)
  const clash = await env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').bind(slug, Number(params.id)).first()
  if (clash) return error(409, 'That category already exists')
  await env.DB.prepare('UPDATE categories SET name = ?, slug = ? WHERE id = ?').bind(name, slug, Number(params.id)).run()
  return json({ ok: true })
}

// Products in a deleted category stay, just without a category.
export async function onRequestDelete({ env, params }) {
  const id = Number(params.id)
  await env.DB.batch([
    env.DB.prepare('UPDATE products SET category_id = NULL WHERE category_id = ?').bind(id),
    env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id),
  ])
  return json({ ok: true })
}
