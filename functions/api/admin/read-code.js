import { json, error } from '../../_lib/util.js'
import { readImage, DEFAULT_MODEL, VISION_MODELS } from '../../_lib/vision.js'
import { logUsage } from '../../_lib/ai-usage.js'
import { priceFromText } from '../../_lib/pricing.js'

// POST /api/admin/read-code (multipart: image, optional model)
// Reads the supplier code from a photo and works out the price with a breakdown.
export async function onRequestPost({ request, env }) {
  let form
  try {
    form = await request.formData()
  } catch {
    return error(400, 'Bad upload')
  }
  const image = form.get('image')
  if (!(image instanceof File)) return error(400, 'Missing image')
  if (image.size > 6 * 1024 * 1024) return error(413, 'Image too large')
  const requested = String(form.get('model') || '')
  const model = VISION_MODELS.includes(requested) ? requested : DEFAULT_MODEL

  const started = Date.now()
  let text
  try {
    const out = await readImage(env, new Uint8Array(await image.arrayBuffer()), { model, mime: image.type || 'image/jpeg' })
    text = out.text
    await logUsage(env, out.usage).catch(() => {})
  } catch (e) {
    // Reading failed (e.g. daily free limit reached): fall back to manual price entry.
    return json({ model, text: null, error: e.message, result: priceFromText('') })
  }
  return json({ model, text, ms: Date.now() - started, result: priceFromText(text) })
}
