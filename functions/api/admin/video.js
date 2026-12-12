import { json, error } from '../../_lib/util.js'
import { MAX_VIDEO_BYTES, VIDEO_TYPES, videoUrl, videoStore, videoStorageReady } from '../../_lib/videos.js'

const TOO_BIG = 'Video is too big (max 50 MB). Send it through WhatsApp first to shrink it.'

// GET /api/admin/video: is video storage set up?
export const onRequestGet = ({ env }) => json({ ready: videoStorageReady(env), max_bytes: MAX_VIDEO_BYTES })

// PUT /api/admin/video  body = the video file, headers: content-type, x-video-id
// The phone's id makes retries overwrite the same file instead of making copies.
export async function onRequestPut({ request, env }) {
  if (!videoStorageReady(env)) return error(503, "Video storage isn't set up yet")
  const len = Number(request.headers.get('content-length') || 0)
  if (len > MAX_VIDEO_BYTES) return error(413, TOO_BIG)
  const mime = (request.headers.get('content-type') || '').split(';')[0].trim()
  const ext = VIDEO_TYPES[mime]
  if (!ext) return error(400, 'Use an MP4, MOV or WebM video')
  const given = request.headers.get('x-video-id') || ''
  const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(given) ? given : crypto.randomUUID()
  const buf = await request.arrayBuffer()
  if (!buf.byteLength) return error(400, 'Empty video')
  if (buf.byteLength > MAX_VIDEO_BYTES) return error(413, TOO_BIG)
  const key = `v/${id}.${ext}`
  try {
    await videoStore(env).put(key, buf, mime)
  } catch (e) {
    return error(e.status || 502, e.message)
  }
  return json({ key, mime, size: buf.byteLength, url: videoUrl(key) }, { status: 201 })
}
