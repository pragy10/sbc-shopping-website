// GET /img/p/<id>.jpg serves product photos from R2, cached at Cloudflare's edge.
// Photo keys are random and never reused, so they can be cached for a year.
export async function onRequestGet({ request, env, params, waitUntil }) {
  const key = (params.path || []).join('/')
  if (!/^p\/[a-z0-9-]{36}(-t)?\.jpg$/.test(key)) return new Response('Not found', { status: 404 })

  const cache = caches.default
  const hit = await cache.match(request)
  if (hit) return hit

  const obj = await env.IMAGES.get(key)
  if (!obj) return new Response('Not found', { status: 404 })
  const headers = new Headers()
  obj.writeHttpMetadata(headers)
  headers.set('etag', obj.httpEtag)
  headers.set('cache-control', 'public, max-age=31536000, immutable')
  headers.set('content-type', 'image/jpeg')
  const res = new Response(obj.body, { headers })
  waitUntil(cache.put(request, res.clone()))
  return res
}
