import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'

// Videos are sent as-is (no AI, no compression) to Backblaze B2 through the site.
export const MAX_VIDEO_MB = 50
const EXT_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp' }

export const isVideo = (f) => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|3gp)$/i.test(f.name)
export const videoType = (f) => (['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp'].includes(f.type) ? f.type : EXT_TYPES[f.name.split('.').pop().toLowerCase()] || 'video/mp4')

export function useVideoReady() {
  const [ready, setReady] = useState(null)
  useEffect(() => {
    api('/api/admin/video').then((d) => setReady(d.ready)).catch(() => setReady(false))
  }, [])
  return ready
}

// Uploads with progress (0–1). `id` makes retries overwrite the same file.
export function uploadVideo(file, id, onProgress) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      reject(Object.assign(new Error(`Video is over ${MAX_VIDEO_MB} MB. Send it through WhatsApp first to shrink it.`), { status: 413 }))
      return
    }
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', '/api/admin/video')
    xhr.setRequestHeader('content-type', videoType(file))
    xhr.setRequestHeader('x-video-id', id)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      let data = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data)
      else reject(Object.assign(new Error(data.error || `Video upload failed (${xhr.status})`), { status: xhr.status }))
    }
    xhr.onerror = () => reject(new Error('Connection lost while uploading the video'))
    xhr.ontimeout = () => reject(new Error('Video upload timed out'))
    xhr.send(file)
  })
}

// Pairs each video with the photo taken (or saved) just before it.
// WhatsApp saves a product's photo and video one after the other, so this usually matches.
// Returns a Map: video index → photo index (only for videos that found a photo).
export function pairVideos(files) {
  const order = files.map((f, i) => ({ f, i, t: f.lastModified || 0 })).sort((a, b) => a.t - b.t || a.i - b.i)
  const pairs = new Map()
  order.forEach((x, pos) => {
    if (!isVideo(x.f)) return
    let photo = null
    for (let k = pos - 1; k >= 0; k--) if (!isVideo(order[k].f)) { photo = order[k]; break }
    if (!photo) for (let k = pos + 1; k < order.length; k++) if (!isVideo(order[k].f)) { photo = order[k]; break }
    if (photo) pairs.set(x.i, photo.i)
  })
  return pairs
}
