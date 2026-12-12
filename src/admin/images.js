// Shrinks photos on the phone before upload: a full photo (max 1600px) and a small one
// (max 600px) for product grids and WhatsApp link previews. A 4 MB phone photo becomes ~250 KB.

const FULL = { max: 1600, quality: 0.82 }
const THUMB = { max: 600, quality: 0.78 }

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Fallback (e.g. iPhone HEIC photos): let the browser's <img> decoder handle it.
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}

function toJpeg(source, srcW, srcH, { max, quality }) {
  const scale = Math.min(1, max / Math.max(srcW, srcH))
  const w = Math.round(srcW * scale)
  const h = Math.round(srcH * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // PNGs with transparency get a white background
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve({ blob: b, w, h }) : reject(new Error('Could not process photo'))), 'image/jpeg', quality),
  )
}

export async function compress(file) {
  const src = await decode(file)
  const w = src.width || src.naturalWidth
  const h = src.height || src.naturalHeight
  const full = await toJpeg(src, w, h, FULL)
  const thumb = await toJpeg(src, w, h, THUMB)
  src.close?.()
  return { full: full.blob, thumb: thumb.blob, width: full.w, height: full.h }
}

// `id` makes the upload safe to retry: the same id always overwrites the same photo.
export async function uploadPhoto(file, id) {
  const c = await compress(file)
  const fd = new FormData()
  if (id) fd.append('id', id)
  fd.append('full', c.full, 'full.jpg')
  fd.append('thumb', c.thumb, 'thumb.jpg')
  fd.append('width', c.width)
  fd.append('height', c.height)
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd, credentials: 'same-origin' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || 'Upload failed')
    err.status = res.status
    throw err
  }
  return data
}

// Photos shared from WhatsApp via Android's share sheet, saved by admin-sw.js.
export async function takeSharedPhotos() {
  if (!('caches' in window)) return []
  const cache = await caches.open('sbc-share-inbox')
  const keys = await cache.keys()
  const files = []
  for (const req of keys.sort((a, b) => a.url.localeCompare(b.url, undefined, { numeric: true }))) {
    const res = await cache.match(req)
    const blob = await res.blob()
    const name = decodeURIComponent(res.headers.get('x-name') || 'photo.jpg')
    files.push(new File([blob], name, { type: blob.type || 'image/jpeg' }))
  }
  await caches.delete('sbc-share-inbox')
  return files
}
