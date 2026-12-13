import { json } from '../../../_lib/util.js'
import { CODE_FIELDS, readCodeInput } from '../../../_lib/codes.js'

// GET /api/admin/codes: all codes with how many products each has.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT ${CODE_FIELDS.split(', ').map((f) => `g.${f}`).join(', ')},
       COUNT(p.id) AS product_count
     FROM code_groups g LEFT JOIN products p ON p.code_group_id = g.id
     GROUP BY g.id ORDER BY g.sort_order, g.code`,
  ).all()
  return json({ codes: results })
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const { value: c, error: err } = readCodeInput(body)
  if (err) return err
  const clash = await env.DB.prepare('SELECT id FROM code_groups WHERE code = ?').bind(c.code).first()
  if (clash) return json({ error: `Code ${c.code} already exists` }, { status: 409 })
  const { m } = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM code_groups').first()
  const row = await env.DB.prepare(
    `INSERT INTO code_groups (code, name, shipping_charge, admin_note, public, sort_order, price_multiplier, price_drop_first, price_drop_last, price_digits, price_prefix, price_number_label, price_rule_text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(c.code, c.name, c.shipping_charge, c.admin_note, c.public, m + 1, c.price_multiplier, c.price_drop_first, c.price_drop_last, c.price_digits, c.price_prefix, c.price_number_label, c.price_rule_text)
    .first()
  return json({ id: row.id, ...c }, { status: 201 })
}
