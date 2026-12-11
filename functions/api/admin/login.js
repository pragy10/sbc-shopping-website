import { createSessionCookie, passwordMatches } from '../../_lib/auth.js'
import { json, error } from '../../_lib/util.js'

const WINDOW = 15 * 60 // 15 minutes
const MAX_FAILS = 8

// POST /api/admin/login { password }
export async function onRequestPost({ request, env }) {
  const ip = request.headers.get('cf-connecting-ip') || 'local'
  const now = Math.floor(Date.now() / 1000)
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?')
    .bind(ip, now - WINDOW)
    .first()
  if (n >= MAX_FAILS) return error(429, 'Too many tries. Please wait 15 minutes.')

  let body
  try {
    body = await request.json()
  } catch {
    return error(400, 'Bad request')
  }
  let ok
  try {
    ok = await passwordMatches(env, body.password || '')
  } catch (e) {
    return error(500, e.message)
  }
  if (!ok) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, now),
      env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(now - 86400),
    ])
    return error(401, 'Wrong password')
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run()
  const secure = new URL(request.url).protocol === 'https:'
  return json({ ok: true }, { headers: { 'set-cookie': await createSessionCookie(env, secure) } })
}
