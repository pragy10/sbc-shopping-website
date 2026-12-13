import { json } from '../../../_lib/util.js'
import { readCodeInput } from '../../../_lib/codes.js'

export async function onRequestPut({ request, env, params }) {
  const id = Number(params.id)
  const body = await request.json().catch(() => ({}))
  const { value: c, error: err } = readCodeInput(body)
  if (err) return err
  const clash = await env.DB.prepare('SELECT id FROM code_groups WHERE code = ? AND id != ?').bind(c.code, id).first()
  if (clash) return json({ error: `Code ${c.code} already exists` }, { status: 409 })
  await env.DB.prepare(
    `UPDATE code_groups SET code=?, name=?, shipping_charge=?, admin_note=?, public=?,
       price_multiplier=?, price_drop_first=?, price_drop_last=?, price_digits=?, price_prefix=?, price_number_label=?, price_rule_text=? WHERE id=?`,
  )
    .bind(c.code, c.name, c.shipping_charge, c.admin_note, c.public, c.price_multiplier, c.price_drop_first, c.price_drop_last, c.price_digits, c.price_prefix, c.price_number_label, c.price_rule_text, id)
    .run()
  return json({ ok: true })
}

// Products with a deleted code stay in the shop, just without a code.
export async function onRequestDelete({ env, params }) {
  const id = Number(params.id)
  await env.DB.batch([
    env.DB.prepare('UPDATE products SET code_group_id = NULL WHERE code_group_id = ?').bind(id),
    env.DB.prepare('DELETE FROM code_groups WHERE id = ?').bind(id),
  ])
  return json({ ok: true })
}
