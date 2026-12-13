// Tracks how much of Cloudflare's free Workers AI allowance this site has used today.
// Free plan: 10,000 neurons a day, reset at 00:00 UTC (5:30 AM in India).
// Llama 3.2 11B Vision costs 4,410 neurons per million input tokens
// and 61,493 per million output tokens.
// This counts only photo reads made by this site; Cloudflare's dashboard is the final word.

export const DAILY_NEURONS = 10000
const IN_PER_TOKEN = 4410 / 1e6
const OUT_PER_TOKEN = 61493 / 1e6
// Used when the model does not report token usage (a typical photo read).
const FALLBACK = { prompt_tokens: 2000, completion_tokens: 30 }

export const today = () => new Date().toISOString().slice(0, 10)

export function neuronsFor(usage) {
  const u = usage && (usage.prompt_tokens || usage.completion_tokens) ? usage : FALLBACK
  return (u.prompt_tokens || 0) * IN_PER_TOKEN + (u.completion_tokens || 0) * OUT_PER_TOKEN
}

// `rates` (neurons per token) is for other models; those calls add neurons but don't count as photos.
export async function logUsage(env, usage, rates) {
  const n = rates
    ? (usage?.prompt_tokens || 900) * rates.in + (usage?.completion_tokens || 80) * rates.out
    : neuronsFor(usage)
  const photo = rates ? 0 : 1
  await env.DB.prepare(
    `INSERT INTO ai_usage (day, calls, neurons) VALUES (?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET calls = calls + excluded.calls, neurons = neurons + excluded.neurons`,
  )
    .bind(today(), photo, n)
    .run()
  return n
}

export async function usageToday(env) {
  const row = await env.DB.prepare('SELECT calls, neurons FROM ai_usage WHERE day = ?').bind(today()).first()
  const calls = row?.calls || 0
  const neurons = Math.round((row?.neurons || 0) * 10) / 10
  const perPhoto = calls ? neurons / calls : neuronsFor(null)
  const reset = new Date()
  reset.setUTCHours(24, 0, 0, 0)
  return {
    day: today(),
    calls,
    neurons,
    limit: DAILY_NEURONS,
    per_photo: Math.round(perPhoto * 10) / 10,
    photos_left: Math.max(0, Math.floor((DAILY_NEURONS - neurons) / perPhoto)),
    resets_at: reset.toISOString(),
  }
}
