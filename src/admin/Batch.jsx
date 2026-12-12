import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { Spinner, useToast } from './ui.jsx'
import { uploadPhoto, takeSharedPhotos } from './images.js'
import AiUsage, { useAiUsage } from './AiUsage.jsx'
import { idbGet, idbSet, idbDel, idbKeys, lsGet, lsSet, uuid, withRetry, askPersistentStorage } from './persist.js'
import { isVideo, pairVideos, uploadVideo, useVideoReady } from './videos.js'

// Every picked photo is saved on the phone first (IndexedDB), then uploaded and read.
// If the page reloads, the phone restarts, or the connection drops, unfinished photos
// carry on from where they stopped. Uploads and drafts use the photo's own id, so a
// retry never creates a duplicate product.
//
// Videos picked together with photos are paired with the photo taken just before them
// (WhatsApp saves a product's photo and video one after the other). A video waits until
// its photo's draft exists, then uploads and attaches to it. Pairs are checked on Review.

const MAX_BATCH = 60
const CONCURRENCY = 2
const KEEP_DONE_MS = 3 * 24 * 3600 * 1000
const PREFIX = 'batch:'
const ACTIVE = ['waiting', 'uploading', 'reading']

const BADGE = {
  ready: ['Ready', 'bg-emerald-100 text-emerald-800'],
  check: ['Check', 'bg-amber-100 text-amber-900'],
  none: ['No code', 'bg-ink/10 text-ink'],
}

// What we keep on disk for an item (the File only until its upload is done).
const toRecord = ({ preview, ...rest }) => rest

export default function Batch() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [categories, setCategories] = useState([])
  const [categoryId, setCategoryId] = useState(() => lsGet('sbc-batch-category', ''))
  const [loggedOut, setLoggedOut] = useState(false)
  const [usage, reloadUsage] = useAiUsage()
  const input = useRef(null)
  const itemsRef = useRef(new Map()) // id → latest item
  const queue = useRef([])
  const running = useRef(new Set())
  const alive = useRef(true)
  const videoReady = useVideoReady()

  // Updates an item on screen and on disk.
  const save = (id, patch) => {
    const cur = itemsRef.current.get(id)
    if (!cur) return
    const next = { ...cur, ...patch }
    itemsRef.current.set(id, next)
    setItems((list) => list.map((x) => (x.id === id ? next : x)))
    return idbSet(PREFIX + id, toRecord(next))
  }

  async function workVideo(id) {
    const it = itemsRef.current.get(id)
    const parent = itemsRef.current.get(it.parentId)
    if (!parent) return save(id, { step: 'error', error: 'Its photo was removed' })
    if (!parent.productId) return save(id, { step: 'waiting', note: null }) // runs again once the photo is done
    try {
      let up = it.upload
      if (!up) {
        save(id, { step: 'uploading', error: null, progress: 0 })
        up = await withRetry(() => uploadVideo(it.file, id, (progress) => save(id, { progress })), { tries: 3 })
        await save(id, { upload: { key: up.key, mime: up.mime, size: up.size } })
      }
      await withRetry(() => api(`/api/admin/products/${parent.productId}/videos`, { method: 'POST', body: { key: up.key, mime: up.mime, size: up.size } }))
      await save(id, { step: 'done', file: null, doneAt: Date.now(), progress: 1 })
    } catch (e) {
      if (e.status === 401 || e.message === 'Please log in') {
        save(id, { step: 'waiting' })
        setLoggedOut(true)
        queue.current = []
        return
      }
      save(id, { step: 'error', error: e.message || 'Video upload failed' })
    }
  }

  async function work(id) {
    let it = itemsRef.current.get(id)
    if (it.kind === 'video') return workVideo(id)
    try {
      if (!it.upload) {
        save(id, { step: 'uploading', error: null })
        const up = await withRetry(() => uploadPhoto(it.file, id), { onRetry: (n) => save(id, { note: `Retrying upload (${n})…` }) })
        await save(id, { upload: { key: up.key, thumb_key: up.thumb_key, width: up.width, height: up.height, thumb: up.thumb }, note: null })
        it = itemsRef.current.get(id)
      }
      save(id, { step: 'reading' })
      const res = await withRetry(
        () =>
          api('/api/admin/drafts', {
            method: 'POST',
            body: { image: { key: it.upload.key, thumb_key: it.upload.thumb_key, width: it.upload.width, height: it.upload.height }, category_id: it.categoryId || null, client_ref: id },
          }),
        { onRetry: (n) => save(id, { note: `Retrying (${n})…` }) },
      )
      // Done: the photo is safely on the server, so drop the local copy of the file.
      await save(id, { step: 'done', productId: res.id, result: res.result, name: res.name, file: null, note: null, doneAt: Date.now() })
      // Its videos can go now.
      enqueue([...itemsRef.current.values()].filter((v) => v.parentId === id && v.step === 'waiting').map((v) => v.id))
    } catch (e) {
      if (e.status === 401 || e.message === 'Please log in') {
        save(id, { step: 'waiting', note: null })
        setLoggedOut(true)
        queue.current = []
        return
      }
      save(id, { step: 'error', error: e.message || 'Something went wrong', note: null })
    }
  }

  function pump() {
    while (alive.current && running.current.size < CONCURRENCY && queue.current.length) {
      const id = queue.current.shift()
      if (running.current.has(id)) continue
      running.current.add(id)
      work(id).finally(() => {
        running.current.delete(id)
        if (!queue.current.length && !running.current.size) reloadUsage()
        pump()
      })
    }
  }

  const enqueue = (ids) => {
    for (const id of ids) if (!queue.current.includes(id) && !running.current.has(id)) queue.current.push(id)
    pump()
  }

  // Load saved work and carry on with anything unfinished.
  useEffect(() => {
    alive.current = true
    askPersistentStorage()
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    ;(async () => {
      const keys = await idbKeys(PREFIX)
      const recs = (await Promise.all(keys.map(idbGet))).filter(Boolean)
      const now = Date.now()
      const keep = []
      for (const r of recs) {
        if (r.step === 'done' && now - (r.doneAt || 0) > KEEP_DONE_MS) idbDel(PREFIX + r.id)
        else if (!r.file && !r.upload) idbDel(PREFIX + r.id) // nothing left to recover
        else keep.push({ ...r, step: ACTIVE.includes(r.step) ? 'waiting' : r.step, preview: r.file ? URL.createObjectURL(r.file) : null })
      }
      keep.sort((a, b) => a.createdAt - b.createdAt)
      keep.forEach((x) => itemsRef.current.set(x.id, x))
      setItems(keep)
      setLoaded(true)
      enqueue(keep.filter((x) => x.step === 'waiting').map((x) => x.id))
      if (keep.some((x) => x.step === 'waiting')) toast('Carrying on with unfinished photos')

      const shared = params.get('shared')
      if (shared) {
        setParams({}, { replace: true })
        if (shared === 'missed') toast('Please pick the photos again', 'error')
        else takeSharedPhotos().then((files) => files.length && addFiles(files))
      }
    })()
    const onOnline = () => pump()
    window.addEventListener('online', onOnline)
    return () => {
      alive.current = false
      window.removeEventListener('online', onOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function addFiles(all) {
    const isPhoto = (f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)
    const photosIn = all.filter(isPhoto)
    if (photosIn.length > MAX_BATCH) toast(`Up to ${MAX_BATCH} photos at a time`, 'error')
    const keptPhotos = new Set(photosIn.slice(0, MAX_BATCH))
    const files = all.filter((f) => keptPhotos.has(f) || (videoReady && isVideo(f)))
    if (!videoReady && all.some(isVideo)) toast('Videos need Backblaze B2 storage first. Only the photos were added.', 'error')
    const pairs = pairVideos(files)
    const now = Date.now()
    const ids = files.map(() => uuid())
    const added = files.map((file, i) => {
      const base = { id: ids[i], file, name: file.name, step: 'waiting', createdAt: now + i }
      if (!isVideo(file)) return { ...base, preview: URL.createObjectURL(file), categoryId: categoryId || null }
      const p = pairs.get(i)
      return p == null
        ? { ...base, kind: 'video', step: 'error', error: 'No photo to pair this video with. Add it from the draft card on Review.', file: null }
        : { ...base, kind: 'video', parentId: ids[p] }
    })
    added.forEach((x) => itemsRef.current.set(x.id, x))
    setItems((list) => [...list, ...added])
    // Save to the phone before starting, so a reload right now loses nothing.
    await Promise.all(added.map((x) => idbSet(PREFIX + x.id, toRecord(x))))
    enqueue(added.filter((x) => x.step === 'waiting').map((x) => x.id))
  }

  const retryFailed = () => {
    const ids = items.filter((x) => x.step === 'error' && (x.file || x.upload)).map((x) => x.id)
    ids.forEach((id) => save(id, { step: 'waiting', error: null }))
    setLoggedOut(false)
    enqueue([...ids, ...items.filter((x) => x.step === 'waiting').map((x) => x.id)])
  }

  const removeItem = (x) => {
    const gone = [x, ...[...itemsRef.current.values()].filter((v) => v.parentId === x.id)]
    for (const g of gone) {
      itemsRef.current.delete(g.id)
      idbDel(PREFIX + g.id)
    }
    const ids = new Set(gone.map((g) => g.id))
    setItems((list) => list.filter((y) => !ids.has(y.id)))
  }

  const clearFinished = () => items.filter((x) => x.step === 'done').forEach(removeItem)

  // A video whose photo failed just waits; it doesn't count as work in progress.
  const busy = items.some((x) => ACTIVE.includes(x.step) && (x.kind !== 'video' || itemsRef.current.get(x.parentId)?.step !== 'error'))
  const photoItems = items.filter((x) => x.kind !== 'video')
  const videosOf = (x) => items.filter((v) => v.parentId === x.id)
  const lonelyVideos = items.filter((x) => x.kind === 'video' && (!x.parentId || !itemsRef.current.get(x.parentId)))
  const done = photoItems.filter((x) => x.step === 'done')
  const failed = items.filter((x) => x.step === 'error' && (x.file || x.upload))
  const count = (s) => done.filter((x) => x.result?.status === s).length

  return (
    <>
      <TopBar back title="Coded photos" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        <AiUsage usage={usage} compact />

        {loggedOut && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            You were logged out. Your photos are saved on this phone.{' '}
            <a href="/admin" className="font-medium underline">Log in again</a> and they'll carry on.
          </div>
        )}

        {categories.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium">Category for new photos <span className="text-xs font-normal text-muted">(optional)</span></p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    const v = String(categoryId) === String(c.id) ? '' : c.id
                    setCategoryId(v)
                    lsSet('sbc-batch-category', v)
                  }}
                  className={`rounded-full px-4 py-2 text-sm ${String(categoryId) === String(c.id) ? 'bg-wine text-white' : 'border border-line bg-white'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => input.current?.click()}
          disabled={!loaded}
          className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-wine/30 bg-white py-8 text-wine disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="12" cy="12.5" r="3.5" /><path d="M8 5l1.5-2h5L16 5" />
          </svg>
          <span className="font-medium">{items.length ? 'Add more coded photos' : 'Pick coded photos'}</span>
          <span className="text-xs text-muted">
            Each photo becomes its own product{videoReady ? '. Pick videos too: each goes with the photo saved just before it.' : ''}
          </span>
        </button>
        <input ref={input} type="file" accept={videoReady ? 'image/*,video/*' : 'image/*'} multiple hidden onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }} />

        {busy && <p className="text-center text-xs text-muted">Safe to reload or lock the phone: unfinished photos carry on when you come back.</p>}

        {usage && photoItems.filter((x) => x.step !== 'done').length > usage.photos_left && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            That's more photos than today's free AI can read. The rest will need prices typed by hand.
          </p>
        )}

        {failed.length > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            <span>{failed.length} file{failed.length === 1 ? '' : 's'} didn't go through</span>
            <button onClick={retryFailed} className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-medium text-white">Try again</button>
          </div>
        )}

        {lonelyVideos.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
            {lonelyVideos.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2">
                <span>🎬 {v.name}: {v.error || 'its photo was removed'}</span>
                <button onClick={() => removeItem(v)} className="shrink-0 underline">Dismiss</button>
              </li>
            ))}
          </ul>
        )}

        {photoItems.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {photoItems.map((x) => (
              <li key={x.id} className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="relative aspect-square bg-blush-100">
                  {(x.preview || x.upload?.thumb) && (
                    <img src={x.preview || x.upload?.thumb} alt="" className={`h-full w-full object-cover ${x.step !== 'done' ? 'opacity-60' : ''}`} />
                  )}
                  {ACTIVE.includes(x.step) && (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-1 text-center text-[0.65rem] font-medium text-wine">
                      {x.step !== 'waiting' && <Spinner className="h-6 w-6" />}
                      {x.note || (x.step === 'waiting' ? 'Waiting' : x.step === 'uploading' ? 'Uploading' : 'Reading code')}
                    </span>
                  )}
                  {videosOf(x).map((v, k) => (
                    <span
                      key={v.id}
                      title={v.error || v.name}
                      style={{ bottom: `${0.25 + k * 1.4}rem` }}
                      className={`absolute left-1 rounded-full px-1.5 py-0.5 text-[0.6rem] font-medium shadow ${v.step === 'error' ? 'bg-red-600 text-white' : v.step === 'done' ? 'bg-white/95 text-emerald-800' : 'bg-white/95 text-wine'}`}
                    >
                      🎬 {v.step === 'done' ? '✓' : v.step === 'error' ? 'failed' : v.step === 'uploading' ? `${Math.round((v.progress || 0) * 100)}%` : 'waiting'}
                    </span>
                  ))}
                  {x.step === 'error' && (
                    <button onClick={() => removeItem(x)} className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-xs shadow" aria-label="Remove">×</button>
                  )}
                </div>
                <div className="px-2 py-1.5 text-[0.7rem] leading-tight">
                  {x.step === 'done' && x.result && (
                    <>
                      <span className={`inline-block rounded-full px-1.5 py-0.5 font-medium ${BADGE[x.result.status]?.[1]}`}>{BADGE[x.result.status]?.[0]}</span>
                      <p className="mt-0.5 truncate font-medium text-ink">{x.result.code ? `${x.result.code} · ${rupees(x.result.price)}` : 'Type price'}</p>
                    </>
                  )}
                  {x.step === 'error' && <p className="line-clamp-2 text-red-600">{x.error}</p>}
                  {ACTIVE.includes(x.step) && <p className="text-muted">…</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {done.length > 0 && (
          <div className="pb-safe sticky bottom-24 space-y-2 rounded-2xl bg-paper/95 py-2 backdrop-blur">
            <p className="text-center text-xs text-muted">
              {count('ready')} ready · {count('check')} to check · {count('none')} without a code
              {busy && ' · still working…'}
            </p>
            <Link to="/review" className="flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white shadow-lg shadow-wine/30">
              Review drafts
            </Link>
            {!busy && (
              <button onClick={clearFinished} className="w-full py-1 text-xs text-muted">Clear finished photos from this list</button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
