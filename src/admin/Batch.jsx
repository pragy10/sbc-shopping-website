import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { Spinner, useToast } from './ui.jsx'
import { uploadPhoto, takeSharedPhotos } from './images.js'
import AiUsage, { useAiUsage } from './AiUsage.jsx'

const MAX_BATCH = 60
let uid = 0

// Two at a time: quick enough, and gentle on mobile data and the free AI.
async function runQueue(items, worker, concurrency = 2) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift())
  }))
}

const BADGE = {
  ready: ['Ready', 'bg-emerald-100 text-emerald-800'],
  check: ['Check', 'bg-amber-100 text-amber-900'],
  none: ['No code', 'bg-ink/10 text-ink'],
}

export default function Batch() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryId, setCategoryId] = useState('')
  const [usage, reloadUsage] = useAiUsage()
  const input = useRef(null)
  const catRef = useRef(categoryId)
  catRef.current = categoryId

  useEffect(() => {
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    const shared = params.get('shared')
    if (shared) {
      setParams({}, { replace: true })
      if (shared === 'missed') toast('Please pick the photos again', 'error')
      else takeSharedPhotos().then((files) => files.length && addFiles(files))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const update = (id, patch) => setItems((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)))

  function addFiles(files) {
    const picked = files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)).slice(0, MAX_BATCH)
    if (files.length > MAX_BATCH) toast(`Up to ${MAX_BATCH} photos at a time`, 'error')
    const added = picked.map((file) => ({ id: ++uid, file, preview: URL.createObjectURL(file), step: 'waiting' }))
    setItems((list) => [...list, ...added])
    runQueue(added, async (item) => {
      try {
        update(item.id, { step: 'uploading' })
        const up = await uploadPhoto(item.file)
        update(item.id, { step: 'reading' })
        const res = await api('/api/admin/drafts', {
          method: 'POST',
          body: { image: { key: up.key, thumb_key: up.thumb_key, width: up.width, height: up.height }, category_id: catRef.current || null },
        })
        update(item.id, { step: 'done', result: res.result, name: res.name })
      } catch (e) {
        update(item.id, { step: 'error', error: e.message })
      }
    }).then(reloadUsage)
  }

  const busy = items.some((x) => ['waiting', 'uploading', 'reading'].includes(x.step))
  const done = items.filter((x) => x.step === 'done')
  const count = (s) => done.filter((x) => x.result?.status === s).length

  return (
    <>
      <TopBar back title="Coded photos" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        <AiUsage usage={usage} compact />

        {categories.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium">Category for these photos <span className="text-xs font-normal text-muted">(optional)</span></p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategoryId((v) => (String(v) === String(c.id) ? '' : c.id))}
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
          className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-wine/30 bg-white py-8 text-wine"
        >
          <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="12" cy="12.5" r="3.5" /><path d="M8 5l1.5-2h5L16 5" />
          </svg>
          <span className="font-medium">{items.length ? 'Add more coded photos' : 'Pick coded photos'}</span>
          <span className="text-xs text-muted">Each photo becomes its own product</span>
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }} />

        {usage && items.length > usage.photos_left && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            That's more photos than today's free AI can read. The rest will need prices typed by hand.
          </p>
        )}

        {items.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {items.map((x) => (
              <li key={x.id} className="overflow-hidden rounded-xl bg-white shadow-sm">
                <div className="relative aspect-square bg-blush-100">
                  <img src={x.preview} alt="" className={`h-full w-full object-cover ${x.step !== 'done' ? 'opacity-60' : ''}`} />
                  {['waiting', 'uploading', 'reading'].includes(x.step) && (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[0.65rem] font-medium text-wine">
                      {x.step !== 'waiting' && <Spinner className="h-6 w-6" />}
                      {x.step === 'waiting' ? 'Waiting' : x.step === 'uploading' ? 'Uploading' : 'Reading code'}
                    </span>
                  )}
                </div>
                <div className="px-2 py-1.5 text-[0.7rem] leading-tight">
                  {x.step === 'done' && (
                    <>
                      <span className={`inline-block rounded-full px-1.5 py-0.5 font-medium ${BADGE[x.result.status][1]}`}>{BADGE[x.result.status][0]}</span>
                      <p className="mt-0.5 truncate font-medium text-ink">
                        {x.result.code ? `${x.result.code} · ${rupees(x.result.price)}` : 'Type price'}
                      </p>
                    </>
                  )}
                  {x.step === 'error' && <p className="text-red-600">{x.error}</p>}
                  {['waiting', 'uploading', 'reading'].includes(x.step) && <p className="text-muted">…</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {done.length > 0 && (
          <div className="pb-safe sticky bottom-24 rounded-2xl bg-paper/95 py-2 backdrop-blur">
            <p className="mb-2 text-center text-xs text-muted">
              {count('ready')} ready · {count('check')} to check · {count('none')} without a code
              {busy && ' · still working…'}
            </p>
            <Link to="/review" className="flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white shadow-lg shadow-wine/30">
              Review {done.length} draft{done.length === 1 ? '' : 's'}
            </Link>
          </div>
        )}
      </div>
    </>
  )
}
