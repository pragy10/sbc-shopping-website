import { json } from '../../../_lib/util.js'

// POST /api/admin/drafts/approve-ready: publish every draft whose code and price were read
// cleanly (no warnings). Drafts that need a look stay in the queue.
export async function onRequestPost({ env }) {
  const res = await env.DB.prepare(
    `UPDATE products SET status='active', review_status=NULL, updated_at=unixepoch()
     WHERE review_status='pending' AND price > 0 AND TRIM(name) != ''
       AND json_extract(price_breakdown, '$.status') = 'ready'`,
  ).run()
  return json({ ok: true, approved: res.meta?.changes ?? 0 })
}
