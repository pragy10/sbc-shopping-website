// Reads the text printed on a jewellery photo using a free open-weight vision model on
// Cloudflare Workers AI. The model only transcribes text; pricing.js does the maths.

export const DEFAULT_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct'

// Models that accept images on Workers AI. Used by the test script to compare accuracy.
export const VISION_MODELS = [
  '@cf/meta/llama-3.2-11b-vision-instruct',
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
]

const PROMPT =
  'This is a jewellery product photo from a supplier. Copy out ALL text that is printed or written on the image ' +
  '(captions, labels, brand names, and product codes like "PC 905", "Lc:1016020", "Dp 813507", "SSG102500", "O 250", ' +
  '"Ani 2050", "SBR 101500", "RC 450", "AK 102000", "RS 150", or "Labella … D NO 4567 … NO 123"). ' +
  'Copy letters and digits exactly as shown; do not translate, explain, guess or calculate anything. ' +
  'Reply with only the text, one line per text block. If there is no text, reply with exactly: NO TEXT'

const toBase64 = (bytes) => {
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(s)
}

const pickText = (res) =>
  typeof res === 'string'
    ? res
    : res?.response ?? res?.result?.response ?? res?.choices?.[0]?.message?.content ?? JSON.stringify(res)

// Llama 3.2 Vision on Workers AI needs a one-time licence acceptance per Cloudflare account.
async function acceptLicence(env, model) {
  try {
    await env.AI.run(model, { prompt: 'agree' })
  } catch {
    /* already accepted or not needed */
  }
}

// Returns just the text. See readImage() for text + token usage.
export async function readImageText(env, bytes, opts) {
  return (await readImage(env, bytes, opts)).text
}

// Returns { text, usage: { prompt_tokens, completion_tokens } | null }
export async function readImage(env, bytes, { model = DEFAULT_MODEL, mime = 'image/jpeg' } = {}) {
  if (!env.AI) throw new Error('Workers AI is not set up (missing AI binding)')
  const dataUrl = `data:${mime};base64,${toBase64(bytes)}`
  const attempts = [
    // Format 1: Llama 3.2 Vision style (image as a separate field)
    () => env.AI.run(model, { messages: [{ role: 'user', content: PROMPT }], image: dataUrl, max_tokens: 200, temperature: 0 }),
    // Format 2: OpenAI-style multimodal messages (Llama 4 Scout, Mistral Small 3.1, …)
    () =>
      env.AI.run(model, {
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: PROMPT },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
        max_tokens: 200,
        temperature: 0,
      }),
    // Format 3: image as a byte array (older Workers AI vision API)
    () => env.AI.run(model, { prompt: PROMPT, image: [...bytes], max_tokens: 200 }),
  ]
  let lastErr
  for (let round = 0; round < 2; round++) {
    for (const attempt of attempts) {
      try {
        const res = await attempt()
        const text = String(pickText(res)).trim()
        return { text: /^no text\.?$/i.test(text) ? '' : text, usage: res?.usage || null }
      } catch (e) {
        lastErr = e
        if (round === 0 && /agree|licen[cs]e/i.test(String(e?.message))) {
          await acceptLicence(env, model)
          break // retry all formats once the licence is accepted
        }
      }
    }
  }
  throw lastErr || new Error('Could not read the image')
}
