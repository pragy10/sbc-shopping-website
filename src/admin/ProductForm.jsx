import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { TopBar } from './AdminApp.jsx'
import { Field, inputClass, Spinner, STATUS, useToast } from './ui.jsx'
import { uploadPhoto, takeSharedPhotos } from './images.js'
import { idbGet, idbSet, idbDel, lsGet, lsSet, lsDel, uuid, withRetry, askPersistentStorage } from './persist.js'
import { applyDiscount } from '../../functions/_lib/util.js'
import { rupees } from '../lib/format.js'
import { isVideo, uploadVideo, useVideoReady } from './videos.js'
import VideoPicker, { MAX_VIDEOS } from './VideoPicker.jsx'
import { useLightbox } from '../components/Lightbox.jsx'

const MAX_PHOTOS = 12
const DEFAULTS_KEY = 'sbc-last-used'
const empty = {
  name: '', price: '', compare_price: '', category_id: '', code_group_id: '', supplier_ref: '', description: '',
  material: '', care: '', delivery_days: '', status: 'active', discount_type: '', discount_value: '',
}
let uid = 0

// Uploads run a few at a time so a phone on mobile data isn't overwhelmed.
async function runQueue(items, worker, concurrency = 3) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift())
  }))
}

function Photos({ photos, setPhotos, addFiles, onRetry }) {
  const input = useRef(null)
  const viewer = useLightbox()
  const all = photos.map((ph) => ({ url: ph.preview || ph.url, thumb: ph.preview || ph.thumb }))
  const move = (i, d) =>
    setPhotos((list) => {
      const next = [...list]
      const j = i + d
      if (j < 0 || j >= next.length) return list
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-sm font-medium">Photos <span className="text-gold">*</span></p>
        <p className="text-xs text-muted">First photo is the cover · {photos.length}/{MAX_PHOTOS}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((ph, i) => (
          <div key={ph.localId} className="relative aspect-square overflow-hidden rounded-xl bg-blush-100">
            <img onClick={() => viewer.open(all, i)} src={ph.preview || ph.thumb} alt="" className={`h-full w-full cursor-zoom-in object-cover ${ph.status === 'uploading' ? 'opacity-50' : ''}`} />
            {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-wine px-2 py-0.5 text-[0.6rem] font-medium text-white">Cover</span>}
            {ph.status === 'uploading' && <span className="absolute inset-0 flex items-center justify-center text-wine"><Spinner className="h-7 w-7" /></span>}
            {ph.status === 'error' && (
              <button type="button" onClick={() => onRetry(ph)} className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-600/70 p-2 text-center text-xs font-medium text-white">
                Upload failed
                <span className="rounded-full bg-white px-2.5 py-1 text-[0.7rem] text-red-700">Tap to retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhotos((list) => list.filter((x) => x.localId !== ph.localId))}
              className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-ink shadow"
              aria-label="Remove photo"
            >
              ×
            </button>
            {photos.length > 1 && (
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="h-7 w-7 rounded-full bg-white/95 text-sm shadow disabled:opacity-0" aria-label="Move left">‹</button>
                <button type="button" disabled={i === photos.length - 1} onClick={() => move(i, 1)} className="h-7 w-7 rounded-full bg-white/95 text-sm shadow disabled:opacity-0" aria-label="Move right">›</button>
              </div>
            )}
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-wine/30 bg-white text-wine"
          >
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="12" cy="12.5" r="3.5" /><path d="M8 5l1.5-2h5L16 5" />
            </svg>
            <span className="text-xs font-medium">{photos.length ? 'Add more' : 'Add photos'}</span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles([...e.target.files])
          e.target.value = ''
        }}
      />
    </section>
  )
}

export default function ProductForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState(() => {
    if (isEdit) return empty
    const last = JSON.parse(localStorage.getItem(DEFAULTS_KEY) || '{}')
    return { ...empty, ...last }
  })
  const [photos, setPhotos] = useState([])
  const [videos, setVideos] = useState([])
  const videoReady = useVideoReady()
  const [categories, setCategories] = useState([])
  const [codes, setCodes] = useState([])
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [more, setMore] = useState(isEdit)
  const [done, setDone] = useState(null)
  const savedRef = useRef(false)
  const [restored, setRestored] = useState(false)
  const ready0 = useRef(false) // true once loading/restoring is finished, so we don't save half-loaded state
  const dirty = useRef(false)
  const clientRef = useRef(uuid()) // makes "Publish" safe to retry without creating a duplicate
  const draftKey = isEdit ? `sbc-form:edit:${id}` : 'sbc-form:new'
  const codeParam = useRef(params.get('code')) // e.g. ?code=RS from the "No code" choice
  const photosRef = useRef(photos)
  photosRef.current = photos
  const videosRef = useRef(videos)
  videosRef.current = videos

  const set = (k) => (e) => {
    dirty.current = true
    setForm((f) => ({ ...f, [k]: e.target.value }))
  }

  useEffect(() => {
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    api('/api/admin/codes')
      .then((d) => {
        setCodes(d.codes)
        const pre = !isEdit && codeParam.current && d.codes.find((c) => c.code === codeParam.current.toUpperCase())
        if (pre) setForm((f) => ({ ...f, code_group_id: pre.id }))
      })
      .catch(() => {})
    askPersistentStorage()
    if (!isEdit) restoreDraft().finally(() => (ready0.current = true))
    if (isEdit) {
      api(`/api/admin/products/${id}`)
        .then(({ product: p }) => {
          setProduct(p)
          setForm({
            ...empty,
            ...Object.fromEntries(Object.keys(empty).map((k) => [k, p[k] ?? ''])),
            // Fixing an AI draft: saving publishes it.
            ...(p.review_status === 'pending' ? { status: 'active', price: p.price ? p.price : '' } : {}),
          })
          setPhotos(p.images.map((im) => ({ ...im, localId: ++uid, status: 'done', isNew: false })))
          setVideos((p.videos || []).map((v) => ({ ...v, localId: ++uid, status: 'done', isNew: false })))
          return restoreDraft()
        })
        .catch((e) => toast(e.message, 'error'))
        .finally(() => {
          setLoading(false)
          ready0.current = true
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Photos shared from WhatsApp via the Android share sheet.
  useEffect(() => {
    const shared = params.get('shared')
    if (!shared) return
    setParams(codeParam.current ? { code: codeParam.current } : {}, { replace: true })
    if (shared === 'missed') {
      toast('Please pick the photos again with "Add photos"', 'error')
      return
    }
    takeSharedPhotos().then((files) => files.length && addFiles(files))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Unsaved work is kept on this phone: fields in localStorage, photos still uploading in IndexedDB.
  // A reload, crash or closed tab brings it all back; photos that were mid-upload carry on.
  async function restoreDraft() {
    const d = lsGet(draftKey)
    if (!d) return
    if (d.clientRef) clientRef.current = d.clientRef
    const back = []
    for (const ph of d.photos || []) {
      if (ph.status === 'done' && ph.key) back.push({ ...ph, localId: ++uid })
      else if (ph.pid) {
        const file = await idbGet(`form-file:${ph.pid}`)
        if (file) back.push({ localId: ++uid, pid: ph.pid, file, preview: URL.createObjectURL(file), status: 'uploading', isNew: true })
      }
    }
    const vback = []
    for (const v of d.videos || []) {
      if (v.status === 'done' && v.key) vback.push({ ...v, localId: ++uid })
      else if (v.vid) {
        const file = await idbGet(`form-video:${v.vid}`)
        if (file) vback.push({ localId: ++uid, vid: v.vid, file, preview: URL.createObjectURL(file), status: 'uploading', isNew: true })
      }
    }
    setForm((f) => ({ ...f, ...d.form }))
    setPhotos(back)
    setVideos(vback)
    if (d.more) setMore(true)
    dirty.current = true
    setRestored(true)
    const pending = back.filter((x) => x.status === 'uploading')
    if (pending.length) startUploads(pending)
    const vpending = vback.filter((x) => x.status === 'uploading')
    if (vpending.length) startVideoUploads(vpending)
  }

  useEffect(() => {
    if (!ready0.current || savedRef.current || !dirty.current) return
    const t = setTimeout(() => {
      lsSet(draftKey, {
        form,
        more,
        clientRef: clientRef.current,
        savedAt: Date.now(),
        photos: photos
          .filter((p) => p.status !== 'error')
          .map(({ key, thumb_key, width, height, thumb, url, isNew, status, pid }) => ({ key, thumb_key, width, height, thumb, url, isNew, status, pid })),
        videos: videos
          .filter((v) => v.status !== 'error')
          .map(({ key, mime, size, url, isNew, status, vid }) => ({ key, mime, size, url, isNew, status: status === 'done' ? 'done' : 'uploading', vid })),
      })
    }, 250)
    return () => clearTimeout(t)
  }, [form, photos, videos, more, draftKey])

  function clearDraft() {
    lsDel(draftKey)
    photosRef.current.forEach((p) => p.pid && idbDel(`form-file:${p.pid}`))
    videosRef.current.forEach((v) => v.vid && idbDel(`form-video:${v.vid}`))
  }

  // "Start over": forget the saved work and delete photos uploaded only for it.
  function discardDraft() {
    if (!window.confirm(isEdit ? 'Throw away your unsaved changes?' : 'Clear this product and its photos?')) return
    const keys = [
      ...photosRef.current.filter((p) => p.isNew && p.key).flatMap((p) => [p.key, p.thumb_key]),
      ...videosRef.current.filter((v) => v.isNew && v.key).map((v) => v.key),
    ]
    if (keys.length) api('/api/admin/upload', { method: 'DELETE', body: { keys } }).catch(() => {})
    clearDraft()
    dirty.current = false
    setRestored(false)
    if (isEdit) {
      window.location.reload()
    } else {
      setPhotos([])
      setVideos([])
      setForm({ ...empty, ...lsGet(DEFAULTS_KEY, {}) })
      clientRef.current = uuid()
    }
  }

  function startUploads(items) {
    runQueue(items, async (item) => {
      try {
        const up = await withRetry(() => uploadPhoto(item.file, item.pid))
        idbDel(`form-file:${item.pid}`)
        setPhotos((list) => list.map((x) => (x.localId === item.localId ? { ...x, ...up, status: 'done', file: undefined } : x)))
      } catch (e) {
        if (e.status === 401 || e.message === 'Please log in') toast('Please log in again. Your photos are saved.', 'error')
        setPhotos((list) => list.map((x) => (x.localId === item.localId ? { ...x, status: 'error', error: e.message } : x)))
      }
    })
  }

  function retryPhoto(ph) {
    setPhotos((list) => list.map((x) => (x.localId === ph.localId ? { ...x, status: 'uploading' } : x)))
    startUploads([ph])
  }

  function addFiles(files) {
    const room = MAX_PHOTOS - photosRef.current.length
    const picked = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)).slice(0, room)
    if (files.length > room) toast(`Only ${MAX_PHOTOS} photos per product`, 'error')
    const items = picked.map((file) => ({ localId: ++uid, pid: uuid(), file, preview: URL.createObjectURL(file), status: 'uploading', isNew: true }))
    dirty.current = true
    setPhotos((list) => [...list, ...items])
    // Save each file on the phone first, so a reload mid-upload loses nothing.
    Promise.all(items.map((it) => idbSet(`form-file:${it.pid}`, it.file))).then(() => startUploads(items))
  }

  // Videos go one at a time: they're big, and phones on mobile data struggle with parallel uploads.
  function startVideoUploads(items) {
    runQueue(
      items,
      async (item) => {
        const patch = (p) => setVideos((list) => list.map((x) => (x.localId === item.localId ? { ...x, ...p } : x)))
        try {
          const up = await withRetry(() => uploadVideo(item.file, item.vid, (progress) => patch({ progress })), { tries: 3 })
          idbDel(`form-video:${item.vid}`)
          patch({ ...up, status: 'done', file: undefined, progress: 1 })
        } catch (e) {
          if (e.status === 401) toast('Please log in again. Your videos are saved.', 'error')
          patch({ status: 'error', error: e.message })
        }
      },
      1,
    )
  }

  function addVideos(files) {
    const room = MAX_VIDEOS - videosRef.current.length
    const picked = files.filter(isVideo).slice(0, room)
    if (files.length > room) toast(`Only ${MAX_VIDEOS} videos per product`, 'error')
    if (!picked.length) return
    const items = picked.map((file) => ({ localId: ++uid, vid: uuid(), file, preview: URL.createObjectURL(file), status: 'uploading', isNew: true }))
    dirty.current = true
    setVideos((list) => [...list, ...items])
    Promise.all(items.map((it) => idbSet(`form-video:${it.vid}`, it.file).catch(() => {}))).then(() => startVideoUploads(items))
  }

  function retryVideo(v) {
    setVideos((list) => list.map((x) => (x.localId === v.localId ? { ...x, status: 'uploading', error: null, progress: 0 } : x)))
    startVideoUploads([v])
  }

  function removeVideo(v) {
    dirty.current = true
    setVideos((list) => list.filter((x) => x.localId !== v.localId))
    if (v.vid) idbDel(`form-video:${v.vid}`)
    // A video uploaded only for this unsaved form is deleted right away (the server refuses if a product uses it).
    if (v.isNew && v.key) api('/api/admin/upload', { method: 'DELETE', body: { keys: [v.key] } }).catch(() => {})
  }

  const uploading = photos.some((p) => p.status === 'uploading') || videos.some((v) => v.status === 'uploading')
  const ready = photos.filter((p) => p.status === 'done')

  const save = async (e) => {
    e.preventDefault()
    if (!ready.length) return toast('Add at least one photo', 'error')
    if (uploading) return toast('Still uploading, please wait', 'error')
    if (videos.some((v) => v.status === 'error') && !window.confirm('A video failed to upload. Save without it?')) return
    setSaving(true)
    const body = {
      ...form,
      client_ref: isEdit ? undefined : clientRef.current,
      images: ready.map(({ key, thumb_key, width, height }) => ({ key, thumb_key, width, height })),
      videos: videos.filter((v) => v.status === 'done' && v.key).map(({ key, mime, size }) => ({ key, mime, size })),
    }
    try {
      if (isEdit) {
        await withRetry(() => api(`/api/admin/products/${id}`, { method: 'PUT', body }))
        savedRef.current = true
        clearDraft()
        toast('Saved')
        navigate(product?.review_status === 'pending' ? '/review' : '/')
      } else {
        const res = await withRetry(() => api('/api/admin/products', { method: 'POST', body }))
        savedRef.current = true
        clearDraft()
        localStorage.setItem(
          DEFAULTS_KEY,
          JSON.stringify({ category_id: form.category_id, code_group_id: form.code_group_id, material: form.material, care: form.care, delivery_days: form.delivery_days }),
        )
        setDone({ ...res, name: form.name, cover: ready[0].thumb || ready[0].preview })
      }
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete "${product.name}" for good? This can't be undone.`)) return
    try {
      await api(`/api/admin/products/${id}`, { method: 'DELETE' })
      savedRef.current = true
      clearDraft()
      toast('Deleted')
      navigate('/')
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  if (done) {
    const link = `${window.location.origin}/product/${done.slug}`
    return (
      <>
        <TopBar title="Published" />
        <div className="animate-fade mx-auto max-w-lg px-6 pt-10 text-center">
          <img src={done.cover} alt="" className="mx-auto h-40 w-40 rounded-3xl object-cover shadow-lg" />
          <p className="mt-6 font-serif text-2xl font-semibold text-wine-900">{done.name} is live ✨</p>
          <p className="mt-1 text-sm text-muted">Code {done.code}</p>
          <div className="mt-8 space-y-3">
            <button
              onClick={() => (navigator.share ? navigator.share({ title: done.name, url: link }).catch(() => {}) : navigator.clipboard?.writeText(link).then(() => toast('Link copied')))}
              className="w-full rounded-full border border-wine py-4 font-medium text-wine"
            >
              Share link
            </button>
            <button
              onClick={() => { setDone(null); setPhotos([]); setVideos([]); setForm((f) => ({ ...f, name: '', price: '', compare_price: '', description: '', discount_type: '', discount_value: '' })); savedRef.current = false; dirty.current = false; clientRef.current = uuid() }}
              className="w-full rounded-full bg-wine py-4 font-medium text-white"
            >
              Add another product
            </button>
            <Link to="/" className="block py-2 text-sm text-muted">Back to products</Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar back title={product?.review_status === 'pending' ? 'Fix draft' : isEdit ? 'Edit product' : 'New product'} right={product && <span className="text-xs text-muted">{product.code}</span>} />
      {loading ? (
        <div className="flex justify-center py-20 text-wine"><Spinner className="h-8 w-8" /></div>
      ) : (
        <form onSubmit={save} className="mx-auto max-w-lg space-y-6 px-4 pt-5">
          {restored && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-gold-100 px-4 py-3 text-sm">
              <span>{isEdit ? 'Your unsaved changes were brought back.' : 'Your unsaved product was brought back.'}</span>
              <button type="button" onClick={discardDraft} className="shrink-0 text-xs font-medium text-wine underline">
                {isEdit ? 'Discard changes' : 'Start over'}
              </button>
            </div>
          )}
          <Photos
            photos={photos}
            setPhotos={(fn) => {
              dirty.current = true
              setPhotos(fn)
            }}
            addFiles={addFiles}
            onRetry={retryPhoto}
          />
          <VideoPicker videos={videos} ready={videoReady} onAdd={addVideos} onRemove={removeVideo} onRetry={retryVideo} />

          <Field label="Name" required>
            <input value={form.name} onChange={set('name')} required maxLength={120} placeholder="e.g. Pearl Kundan Choker" className={inputClass} />
          </Field>

          <Field label="Price (₹)" required>
            <input value={form.price} onChange={set('price')} required inputMode="decimal" placeholder="1499" className={inputClass} />
          </Field>
          {product?.price_breakdown?.code && (
            <div className="-mt-3 rounded-xl bg-gold-100/60 px-3 py-2 text-xs text-ink/80">
              <p className="font-medium text-ink">
                Read from photo: {product.price_breakdown.code} {product.price_breakdown.matched && `· ${product.price_breakdown.matched}`}
              </p>
              {product.price_breakdown.steps?.map((st, i) => <p key={i}>{st}</p>)}
              {product.price_breakdown.warnings?.map((w, i) => <p key={i} className="text-amber-900">⚠ {w}</p>)}
            </div>
          )}

          <div>
            <p className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
              <span>Discount</span>
              <span className="text-xs font-normal text-muted">Optional</span>
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-white p-1">
              {[['', 'None'], ['amount', '₹ off'], ['percent', '% off']].map(([k, label]) => (
                <button
                  type="button"
                  key={k || 'none'}
                  onClick={() => {
                    dirty.current = true
                    setForm((f) => ({ ...f, discount_type: k, discount_value: k ? f.discount_value : '' }))
                  }}
                  className={`rounded-full py-2.5 text-sm ${(form.discount_type || '') === k ? 'bg-wine text-white' : 'text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {form.discount_type && (
              <div className="mt-2 flex items-center gap-3">
                <input
                  value={form.discount_value ?? ''}
                  onChange={set('discount_value')}
                  inputMode="decimal"
                  placeholder={form.discount_type === 'percent' ? 'e.g. 10' : 'e.g. 150'}
                  className={`${inputClass} w-32 py-3`}
                  aria-label={form.discount_type === 'percent' ? 'Discount percent' : 'Discount in rupees'}
                />
                <span className="text-sm text-muted">{form.discount_type === 'percent' ? '% off' : '₹ off'}</span>
              </div>
            )}
            {(() => {
              const price = Number(String(form.price).replace(/[₹,\s]/g, ''))
              const d = applyDiscount(price, form.discount_type, form.discount_value)
              if (!(price > 0) || !d.label) return null
              return (
                <p className="mt-2 text-sm">
                  Customer pays <span className="font-semibold text-wine">{rupees(d.final)}</span>{' '}
                  <span className="text-muted line-through">{rupees(price)}</span> <span className="text-gold">{d.label}</span>
                </p>
              )
            })()}
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">Category</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setForm((f) => ({ ...f, category_id: String(f.category_id) === String(c.id) ? '' : c.id }))}
                  className={`rounded-full px-4 py-2.5 text-sm ${String(form.category_id) === String(c.id) ? 'bg-wine text-white' : 'border border-line bg-white'}`}
                >
                  {c.name}
                </button>
              ))}
              <Link to="/categories" className="rounded-full px-3 py-2.5 text-sm text-gold">+ New</Link>
            </div>
          </div>

          <div>
            <p className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
              <span>Code</span>
              <span className="text-xs font-normal text-muted">Sets the shipping charge</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {codes.map((c) => {
                const on = String(form.code_group_id) === String(c.id)
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setForm((f) => ({ ...f, code_group_id: on ? '' : c.id }))}
                    className={`rounded-full px-4 py-2 text-sm ${on ? 'bg-gold text-white' : 'border border-line bg-white'}`}
                  >
                    <span className="font-semibold">{c.code}</span>
                    <span className={`ml-1.5 text-xs ${on ? 'text-white/80' : 'text-muted'}`}>
                      {c.shipping_charge === 0 ? 'free ship' : `₹${c.shipping_charge} ship`}
                    </span>
                  </button>
                )
              })}
              <Link to="/codes" className="rounded-full px-3 py-2 text-sm text-gold">{codes.length ? '+ New' : '+ Add codes (LC, P, K…)'}</Link>
            </div>
            {form.code_group_id && (
              <input
                value={form.supplier_ref}
                onChange={set('supplier_ref')}
                maxLength={60}
                placeholder="Supplier's item no. (optional, only you see it)"
                className={`${inputClass} mt-2 py-3 text-sm`}
              />
            )}
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">Show in shop as</p>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-white p-1">
              {Object.entries(STATUS).map(([k, v]) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => setForm((f) => ({ ...f, status: k }))}
                  className={`rounded-full py-2.5 text-sm ${form.status === k ? 'bg-wine text-white' : 'text-ink'}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {!more ? (
            <button type="button" onClick={() => setMore(true)} className="w-full rounded-xl border border-dashed border-line py-3.5 text-sm text-wine">
              + Add description, material, care & delivery (optional)
            </button>
          ) : (
            <div className="space-y-5 rounded-2xl bg-blush-50 p-4">
              <Field label="Description" hint="Optional">
                <textarea value={form.description} onChange={set('description')} rows={4} placeholder="What makes this piece special" className={inputClass} />
              </Field>
              <Field label="Material" hint="Optional">
                <input value={form.material} onChange={set('material')} placeholder="e.g. Brass, gold plated, kundan stones" className={inputClass} />
              </Field>
              <Field label="Care instructions" hint="Optional">
                <textarea value={form.care} onChange={set('care')} rows={3} placeholder="e.g. Keep away from water and perfume" className={inputClass} />
              </Field>
              <Field label="Ships in" hint="e.g. 7–10 days">
                <input value={form.delivery_days} onChange={set('delivery_days')} placeholder="7–10 days" className={inputClass} />
              </Field>
              {!isEdit && <p className="text-xs text-muted">Material, care and delivery are remembered for your next product.</p>}
            </div>
          )}

          {isEdit && (
            <button type="button" onClick={remove} className="w-full py-3 text-sm text-red-600">Delete this product</button>
          )}

          <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 pt-3 backdrop-blur">
            <button
              disabled={saving || uploading}
              className="mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white shadow-lg shadow-wine/30 disabled:opacity-60"
            >
              {(saving || uploading) && <Spinner />}
              {uploading ? (videos.some((v) => v.status === 'uploading') ? 'Uploading video…' : 'Uploading photos…') : product?.review_status === 'pending' ? 'Save & publish' : isEdit ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </form>
      )}
    </>
  )
}
