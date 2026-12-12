import { AwsClient } from 'aws4fetch'

// Product videos live in Backblaze B2 (10 GB free; downloads to Cloudflare are free).
// Set up with the B2_* settings: B2_BUCKET and B2_ENDPOINT in wrangler.toml,
// B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY as Cloudflare secrets (and in .dev.vars for local testing).
// Up to 50 MB per video, max 3 per product.
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
export const MAX_VIDEOS = 3
export const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/3gpp': '3gp' }

export const validVideoKey = (k) => typeof k === 'string' && /^v\/[a-z0-9-]{36}\.(mp4|mov|webm|3gp)$/.test(k)
export const videoUrl = (key) => (key ? `/vid/${key}` : null)

export function readVideos(list) {
  const out = []
  for (const v of (Array.isArray(list) ? list : []).slice(0, MAX_VIDEOS)) {
    if (!validVideoKey(v?.key)) return { error: 'Invalid video' }
    out.push({ key: v.key, mime: VIDEO_TYPES[v.mime] ? v.mime : 'video/mp4', size: Number(v.size) || null })
  }
  return { value: out }
}

export async function videosFor(db, ids) {
  const map = new Map(ids.map((id) => [id, []]))
  if (!ids.length) return map
  const { results } = await db
    .prepare(`SELECT * FROM product_videos WHERE product_id IN (${ids.map(() => '?').join(',')}) ORDER BY product_id, sort_order, id`)
    .bind(...ids)
    .all()
  for (const v of results) map.get(v.product_id)?.push({ id: v.id, key: v.key, mime: v.mime, size: v.size, url: videoUrl(v.key) })
  return map
}

export const insertVideos = (db, productId, videos) =>
  videos.map((v, i) =>
    db.prepare('INSERT INTO product_videos (product_id, key, mime, size, sort_order) VALUES (?, ?, ?, ?, ?)').bind(productId, v.key, v.mime, v.size, i),
  )

// Key names follow Backblaze's own: B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY (the short B2_KEY_ID / B2_APP_KEY also work).
const keyId = (env) => env.B2_APPLICATION_KEY_ID || env.B2_KEY_ID
const appKey = (env) => env.B2_APPLICATION_KEY || env.B2_APP_KEY
export const videoStorageReady = (env) => Boolean(keyId(env) && appKey(env) && env.B2_BUCKET && env.B2_ENDPOINT)

export function videoStore(env) {
  if (!videoStorageReady(env)) throw Object.assign(new Error("Video storage isn't set up yet (Backblaze B2 settings are missing)"), { status: 503 })
  // B2_ENDPOINT looks like s3.us-east-005.backblazeb2.com (https is added; an explicit http:// is kept for local tests).
  const ep = env.B2_ENDPOINT.trim().replace(/\/$/, '')
  const base = /^https?:\/\//.test(ep) ? ep : `https://${ep}`
  const region = /s3\.([a-z0-9-]+)\.backblazeb2\.com/.exec(base)?.[1] || 'us-east-005'
  const aws = new AwsClient({ accessKeyId: keyId(env), secretAccessKey: appKey(env), service: 's3', region })
  const url = (key) => `${base}/${env.B2_BUCKET}/${key}`
  const check = async (res, what) => {
    if (res.ok || res.status === 206) return res
    const body = await res.text().catch(() => '')
    throw Object.assign(new Error(`Video storage ${what} failed (${res.status}) ${body.slice(0, 200)}`), { status: 502 })
  }
  return {
    put: async (key, buf, mime) => check(await aws.fetch(url(key), { method: 'PUT', body: buf, headers: { 'content-type': mime } }), 'upload'),
    get: async (key, range) => {
      const res = await aws.fetch(url(key), { headers: range ? { range } : {} })
      if (res.status === 404) return null
      return check(res, 'read')
    },
    delete: async (keys) => {
      await Promise.all([].concat(keys).map((k) => aws.fetch(url(k), { method: 'DELETE' }).catch(() => {})))
    },
  }
}

// Best-effort delete that never throws (also fine when B2 isn't set up).
export async function deleteVideos(env, keys) {
  if (!keys?.length || !videoStorageReady(env)) return
  await videoStore(env).delete(keys).catch(() => {})
}
