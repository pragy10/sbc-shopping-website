import { json } from '../../_lib/util.js'
import { videoStorageReady } from '../../_lib/videos.js'

// GET /api/admin/storage: how full each free storage is.
//   Photos:   Workers KV, 1 GB free (R2: 10 GB), plus 1,000 writes and 1,000 deletes a day
//   Videos:   Backblaze B2, 10 GB free
//   Database: Cloudflare D1, 500 MB per database on the free plan
// Photo sizes are recorded as they're uploaded. Photos saved before the meter existed are
// estimated from the average size of the recorded ones.
const GB = 1024 ** 3
const MB = 1024 ** 2
const DEFAULT_FILE = 150 * 1024 // average of a photo and its thumbnail when nothing is recorded yet

export async function onRequestGet({ env }) {
  const day = new Date().toISOString().slice(0, 10)
  const q = (sql, ...b) => env.DB.prepare(sql).bind(...b)
  let rec = { n: 0, bytes: 0 }
  let untracked = 0
  let ops = null
  let dbBytes = null
  try {
    const [r1, r2, r3] = await env.DB.batch([
      q('SELECT COUNT(*) AS n, COALESCE(SUM(bytes), 0) AS bytes FROM stored_files'),
      q(`SELECT COUNT(*) AS n FROM (
           SELECT key AS k FROM product_images UNION SELECT thumb_key FROM product_images
           UNION SELECT photo_key FROM reviews WHERE photo_key IS NOT NULL UNION SELECT thumb_key FROM reviews WHERE thumb_key IS NOT NULL
         ) WHERE k IS NOT NULL AND k NOT IN (SELECT key FROM stored_files)`),
      q('SELECT writes, deletes FROM storage_ops WHERE day = ?', day),
    ])
    rec = r1.results[0]
    untracked = r2.results[0].n
    ops = r3.results[0] || { writes: 0, deletes: 0 }
    dbBytes = r1.meta?.size_after ?? null
  } catch {
    // Tracking tables missing: run the migration. Fall back to counting files.
    const r = await q('SELECT COUNT(*) AS n FROM product_images').first()
    untracked = (r?.n || 0) * 2
  }
  // Blend in the default so a handful of recorded files can't swing the estimate wildly.
  const avg = (rec.bytes + DEFAULT_FILE * 10) / (rec.n + 10)
  const photoBytes = rec.bytes + untracked * avg
  const photoLimit = env.IMAGES ? 10 * GB : 1 * GB

  const vid = await q('SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM product_videos')
    .first()
    .catch(() => ({ n: 0, bytes: 0 }))
  if (dbBytes == null) dbBytes = (await q('SELECT 1').run().catch(() => null))?.meta?.size_after ?? null

  return json({
    photos: {
      store: env.IMAGES ? 'R2' : 'Workers KV',
      bytes: Math.round(photoBytes),
      limit: photoLimit,
      files: rec.n + untracked,
      estimated: untracked > 0,
      // Each product photo is 2 files (photo + thumbnail).
      photos_left: Math.max(0, Math.floor((photoLimit - photoBytes) / (avg * 2))),
      writes_today: ops?.writes ?? null,
      deletes_today: ops?.deletes ?? null,
      daily_limit: env.IMAGES ? null : 1000,
    },
    videos: { ready: videoStorageReady(env), bytes: vid.bytes, count: vid.n, limit: 10 * GB },
    database: { bytes: dbBytes, limit: 500 * MB },
    resets_at: new Date(new Date().setUTCHours(24, 0, 0, 0)).toISOString(),
  })
}
