import { json, error } from '../../../_lib/util.js'
import { ruleFromWords, RULE_RATES } from '../../../_lib/rule-words.js'
import { logUsage } from '../../../_lib/ai-usage.js'

// POST /api/admin/codes/parse-rule { code, description }
// Reads a price rule written in plain words and returns the rule fields plus worked examples.
// Nothing is saved here: the seller checks the filled-in boxes, then saves the code as usual.
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const description = String(body.description || '').trim().slice(0, 500)
  if (description.length < 3) return error(400, 'Describe how the price is worked out, e.g. "code number × 4"')
  const code = String(body.code || '').trim().toUpperCase().slice(0, 12)
  const out = await ruleFromWords(env, code, description)
  if (out.usage || out.source === 'ai') await logUsage(env, out.usage, RULE_RATES).catch(() => {})
  delete out.usage
  return json(out)
}
