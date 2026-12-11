// Service worker for the seller's admin app.
// Its main job: receive photos shared from WhatsApp/Gallery via Android's share sheet
// ("Share → SB Admin"), keep them for a moment, and open the "Add product" screen.

const SHARE_CACHE = 'sbc-share-inbox'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method === 'POST' && url.pathname === '/admin/share-target') {
    event.respondWith(receiveShare(event.request))
  }
  // Everything else goes to the network as normal.
})

async function receiveShare(request) {
  const form = await request.formData()
  const files = form.getAll('photos').filter((f) => f && typeof f === 'object' && f.size > 0)
  await caches.delete(SHARE_CACHE)
  const cache = await caches.open(SHARE_CACHE)
  await Promise.all(
    files.slice(0, 12).map((file, i) =>
      cache.put(
        `/__shared/${i}`,
        new Response(file, { headers: { 'content-type': file.type || 'image/jpeg', 'x-name': encodeURIComponent(file.name || `photo-${i}.jpg`) } }),
      ),
    ),
  )
  return Response.redirect(`/admin/add?shared=${files.length}`, 303)
}
