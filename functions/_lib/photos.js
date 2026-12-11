// Photo storage. New photos go to R2 (binding IMAGES) if it is set up, otherwise to
// Workers KV (binding PHOTOS). Reads and deletes check both, so photos saved in KV keep
// working after R2 is switched on later.
// KV needs no payment card. Free plan: 1 GB (about 3,000+ photos at ~300 KB per photo + thumbnail),
// 1,000 writes a day (each photo is 2 writes, so about 500 photos a day) and 100,000 reads a day.
// Photos are cached at Cloudflare's edge, so most views don't use a read.

function kvStore(kv) {
  return {
    put: (key, buf) => kv.put(key, buf),
    async get(key) {
      const buf = await kv.get(key, 'arrayBuffer')
      if (!buf) return null
      return {
        body: buf,
        arrayBuffer: async () => buf,
        httpEtag: `"${key.replace(/\W/g, '')}"`,
        writeHttpMetadata: (h) => h.set('content-type', 'image/jpeg'),
      }
    },
    delete: async (keys) => {
      await Promise.all([].concat(keys).map((k) => kv.delete(k)))
    },
  }
}

export function photos(env) {
  const r2 = env.IMAGES || null
  const kv = env.PHOTOS ? kvStore(env.PHOTOS) : null
  if (!r2 && !kv) throw new Error('Photo storage is not set up (add the PHOTOS KV namespace in wrangler.toml)')
  if (!r2) return kv
  if (!kv) return r2
  return {
    put: (key, buf, meta) => r2.put(key, buf, meta),
    get: async (key) => (await r2.get(key)) || kv.get(key),
    delete: (keys) => Promise.all([r2.delete(keys), kv.delete(keys)]),
  }
}
