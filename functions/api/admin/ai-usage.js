import { json } from '../../_lib/util.js'
import { usageToday } from '../../_lib/ai-usage.js'

// GET /api/admin/ai-usage: today's free AI allowance and how much is used.
export async function onRequestGet({ env }) {
  return json(await usageToday(env))
}
