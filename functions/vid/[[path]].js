// GET /vid/v/<id>.mp4 plays product videos from Backblaze B2.
// Range requests are passed through, so phones can stream and seek without downloading it all.
import { validVideoKey, videoStore, videoStorageReady } from '../_lib/videos.js'

const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp' }

export async function onRequestGet({ request, env, params }) {
  const key = (params.path || []).join('/')
  if (!validVideoKey(key) || !videoStorageReady(env)) return new Response('Not found', { status: 404 })
  const res = await videoStore(env)
    .get(key, request.headers.get('range'))
    .catch(() => null)
  if (!res) return new Response('Not found', { status: 404 })
  const headers = new Headers()
  for (const h of ['content-length', 'content-range', 'etag', 'last-modified']) {
    const v = res.headers.get(h)
    if (v) headers.set(h, v)
  }
  headers.set('content-type', TYPES[key.split('.').pop()] || 'video/mp4')
  headers.set('accept-ranges', 'bytes')
  headers.set('cache-control', 'public, max-age=31536000, immutable')
  return new Response(res.body, { status: res.status, headers })
}
