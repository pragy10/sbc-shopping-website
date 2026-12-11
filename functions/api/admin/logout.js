import { clearSessionCookie } from '../../_lib/auth.js'
import { json } from '../../_lib/util.js'

export async function onRequestPost({ request }) {
  const secure = new URL(request.url).protocol === 'https:'
  return json({ ok: true }, { headers: { 'set-cookie': clearSessionCookie(secure) } })
}
