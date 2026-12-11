import { passwordMatches, setPassword, createSessionCookie } from '../../_lib/auth.js'
import { json, error } from '../../_lib/util.js'

// POST /api/admin/password { current, next }
// Changes the admin password. This phone stays logged in; every other device is logged out.
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const current = String(body.current || '')
  const next = String(body.next || '')
  if (next.length < 8) return error(400, 'New password must be at least 8 characters')
  if (next.length > 200) return error(400, 'New password is too long')
  if (!(await passwordMatches(env, current))) return error(403, 'Current password is wrong')
  await setPassword(env, next)
  const secure = new URL(request.url).protocol === 'https:'
  return json({ ok: true }, { headers: { 'set-cookie': await createSessionCookie(env, secure) } })
}
