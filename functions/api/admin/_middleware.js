import { isAuthed } from '../../_lib/auth.js'
import { error } from '../../_lib/util.js'

// Protects every /api/admin/* route except login.
export async function onRequest(context) {
  const { request, env } = context
  const url = new URL(request.url)

  // Block cross-site form posts (CSRF): writes must come from our own pages.
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = request.headers.get('origin')
    if (origin && origin !== url.origin) return error(403, 'Bad origin')
  }

  if (url.pathname === '/api/admin/login') return context.next()
  try {
    if (!(await isAuthed(request, env))) return error(401, 'Please log in')
  } catch (e) {
    return error(500, e.message)
  }
  const res = await context.next()
  const out = new Response(res.body, res)
  out.headers.set('cache-control', 'no-store')
  return out
}
