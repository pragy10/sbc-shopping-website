import { json, error, slugify } from '../../../_lib/util.js'

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.slug, c.name, c.sort_order, COUNT(p.id) AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id ORDER BY c.sort_order, c.name`,
  ).all()
  return json({ categories: results })
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const name = String(body.name || '').trim().slice(0, 40)
  if (!name) return error(400, 'Name is required')
  const slug = slugify(name)
  const clash = await env.DB.prepare('SELECT id FROM categories WHERE slug = ?').bind(slug).first()
  if (clash) return error(409, 'That category already exists')
  const { m } = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories').first()
  const row = await env.DB.prepare('INSERT INTO categories (slug, name, sort_order) VALUES (?, ?, ?) RETURNING id')
    .bind(slug, name, m + 1)
    .first()
  return json({ id: row.id, slug, name }, { status: 201 })
}
