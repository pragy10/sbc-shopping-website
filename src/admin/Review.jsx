import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { inputClass, Spinner, useToast } from './ui.jsx'
import { useGallerySelect, SelectHeader, SelectActions } from './selection.jsx'
import { lsGet, lsSet, uuid, withRetry } from './persist.js'
import { isVideo, uploadVideo, useVideoReady } from './videos.js'
import VideoPicker from './VideoPicker.jsx'

const BADGE = {
  ready: ['Ready', 'bg-emerald-100 text-emerald-800'],
  check: ['Please check', 'bg-amber-100 text-amber-900'],
  none: ['No code found', 'bg-ink/10 text-ink'],
}
// Name/price/category edits typed on this screen are kept on the phone until approved,
// so a reload doesn't lose them.
const EDITS_KEY = 'sbc-review-edits'

// Videos on a draft card: uploaded straight away and attached to the draft.
function useDraftVideos(d) {
  const toast = useToast()
  const [videos, setVideos] = useState(() => (d.videos || []).map((v) => ({ ...v, localId: v.key, status: 'done' })))
  const patch = (localId, p) => setVideos((list) => list.map((x) => (x.localId === localId ? { ...x, ...p } : x)))
  const run = async (item) => {
    try {
      const up = await withRetry(() => uploadVideo(item.file, item.vid, (progress) => patch(item.localId, { progress })), { tries: 3 })
      await withRetry(() => api(`/api/admin/products/${d.id}/videos`, { method: 'POST', body: { key: up.key, mime: up.mime, size: up.size } }))
      patch(item.localId, { ...up, status: 'done', file: undefined })
    } catch (e) {
      patch(item.localId, { status: 'error', error: e.message })
    }
  }
  const add = async (files) => {
    const items = files.filter(isVideo).map((file) => ({ localId: uuid(), vid: uuid(), file, preview: URL.createObjectURL(file), status: 'uploading' }))
    setVideos((list) => [...list, ...items])
    for (const it of items) await run(it)
  }
  const retry = (v) => {
    patch(v.localId, { status: 'uploading', error: null, progress: 0 })
    run(v)
  }
  const remove = async (v) => {
    if (v.status === 'done' && !window.confirm('Remove this video?')) return
    setVideos((list) => list.filter((x) => x.localId !== v.localId))
    if (v.key) await api(`/api/admin/products/${d.id}/videos?key=${encodeURIComponent(v.key)}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'))
  }
  return { videos, add, retry, remove, uploading: videos.some((v) => v.status === 'uploading') }
}

function DraftCard({ d, edit, setEdit, categories, selected, onSelect, onApproved, onDeleted, videoReady }) {
  const toast = useToast()
  const vids = useDraftVideos(d)
  const b = d.price_breakdown || { status: 'none', steps: [], warnings: [] }
  const [busy, setBusy] = useState(false)
  const [big, setBig] = useState(false)
  const { name, price, category_id: categoryId } = edit
  const changed = b.price != null && price !== '' && Number(price) !== Number(b.price)
  const canApprove = name.trim() && Number(price) > 0 && !vids.uploading

  const approve = async () => {
    setBusy(true)
    try {
      await withRetry(() => api(`/api/admin/drafts/${d.id}`, { method: 'POST', body: { name, price, category_id: categoryId || null } }))
      toast(`${name} is live`)
      onApproved([d.id])
    } catch (e) {
      toast(e.message, 'error')
      setBusy(false)
    }
  }
  const remove = async () => {
    if (!window.confirm('Delete this draft and its photo?')) return
    setBusy(true)
    try {
      await api(`/api/admin/products/${d.id}`, { method: 'DELETE' })
      onDeleted(d.id)
    } catch (e) {
      toast(e.message, 'error')
      setBusy(false)
    }
  }

  return (
    <li className={`overflow-hidden rounded-2xl bg-white shadow-sm ${selected ? 'ring-2 ring-wine' : ''}`}>
      <div data-sel-id={d.id} className={`flex select-none gap-3 p-3 ${selected ? 'bg-wine/5' : ''}`} style={{ WebkitTouchCallout: 'none' }}>
        <div className="relative shrink-0">
          <button onClick={() => setBig(!big)} aria-label="Enlarge photo (long-press to select)">
            <img src={d.images[0]?.thumb} alt="" draggable={false} className="h-28 w-28 rounded-xl bg-blush-100 object-cover" />
          </button>
          <label className="absolute top-1.5 left-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 shadow">
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelect(d.id, e.target.checked)}
              className="h-5 w-5 accent-wine"
              aria-label={`Select ${name || 'draft'}`}
            />
          </label>
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[b.status]?.[1]}`}>{BADGE[b.status]?.[0]}</span>
          {b.code ? (
            <p className="mt-1.5">
              <span className="rounded bg-gold-100 px-1.5 py-0.5 text-xs font-semibold text-gold">{b.code}</span>
              <span className="ml-1.5 font-mono text-xs text-ink/80">{b.matched}</span>
            </p>
          ) : null}
          <ol className="mt-1.5 space-y-0.5 text-xs text-ink/80">
            {b.steps?.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          {b.price != null && <p className="mt-1 font-semibold text-wine">{rupees(b.price)}</p>}
        </div>
      </div>
      {big && <img src={d.images[0]?.url} alt="" className="w-full bg-blush-100" onClick={() => setBig(false)} />}
      {b.warnings?.length > 0 && (
        <ul className="mx-3 mb-2 space-y-1 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {b.warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}
        </ul>
      )}
      {d.ai_text && (
        <details className="mx-3 mb-2 text-xs text-muted">
          <summary className="cursor-pointer">Text read from the photo</summary>
          <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-blush-50 p-2 font-mono text-[0.7rem] text-ink">{d.ai_text}</pre>
        </details>
      )}
      {videoReady && (
        <div className="mx-3 mb-2 flex items-center gap-3">
          <VideoPicker compact videos={vids.videos} ready={videoReady} onAdd={vids.add} onRemove={vids.remove} onRetry={vids.retry} />
          {vids.videos.length > 0 && d.videos?.length > 0 && <p className="text-[0.7rem] text-muted">Paired automatically. Remove it if it's the wrong video.</p>}
        </div>
      )}
      <div className="space-y-2 border-t border-line p-3">
        <input value={name} onChange={(e) => setEdit({ name: e.target.value })} maxLength={120} placeholder="Name" className={`${inputClass} py-3`} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <input value={price} onChange={(e) => setEdit({ price: e.target.value })} inputMode="decimal" placeholder="Price ₹" className={`${inputClass} py-3`} />
            {changed && <p className="mt-0.5 text-[0.7rem] text-amber-800">Calculated: {rupees(b.price)}</p>}
          </div>
          <select value={categoryId || ''} onChange={(e) => setEdit({ category_id: e.target.value })} className={`${inputClass} py-3`}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button onClick={approve} disabled={busy || !canApprove} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-wine py-3 text-sm font-medium text-white disabled:opacity-50">
            {busy && <Spinner className="h-4 w-4" />} Approve & publish
          </button>
          <Link to={`/edit/${d.id}`} className="rounded-full border border-wine px-4 py-3 text-sm text-wine">Fix</Link>
          <button onClick={remove} disabled={busy} className="px-2 py-3 text-sm text-red-600">Delete</button>
        </div>
      </div>
    </li>
  )
}

export default function Review() {
  const toast = useToast()
  const [drafts, setDrafts] = useState(null)
  const [categories, setCategories] = useState([])
  const [edits, setEdits] = useState(() => lsGet(EDITS_KEY, {}))
  const [busy, setBusy] = useState(false)
  const videoReady = useVideoReady()

  const load = () => api('/api/admin/drafts').then((d) => setDrafts(d.drafts)).catch((e) => toast(e.message, 'error'))
  useEffect(() => {
    load()
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Saved edits for drafts that no longer exist are dropped.
  useEffect(() => {
    if (!drafts) return
    const ids = new Set(drafts.map((d) => String(d.id)))
    const kept = Object.fromEntries(Object.entries(edits).filter(([k]) => ids.has(k)))
    lsSet(EDITS_KEY, kept)
  }, [edits, drafts])

  const editOf = (d) => ({
    name: d.name,
    price: d.price ? String(d.price) : '',
    category_id: d.category_id || '',
    ...edits[d.id],
  })
  const setEdit = (id) => (patch) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...patch } }))

  const approvable = useMemo(
    () => (drafts || []).filter((d) => {
      const e = editOf(d)
      return e.name.trim() && Number(e.price) > 0
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drafts, edits],
  )
  const order = useMemo(() => (drafts || []).map((d) => d.id), [drafts])
  const sel = useGallerySelect({ order })
  const { selected, setSelected } = sel
  const picked = (drafts || []).filter((d) => selected.has(d.id))
  const chosen = approvable.filter((d) => selected.has(d.id))
  const ready = approvable.filter((d) => d.price_breakdown?.status === 'ready')

  // Ticking a box starts selection mode (so Back clears it), like long-pressing does.
  const select = (id, on) => {
    if (!sel.selecting) sel.enter(on ? [id] : [])
    else
      setSelected((s) => {
        const n = new Set(s)
        on ? n.add(id) : n.delete(id)
        return n
      })
  }
  const pick = (ids) => (sel.selecting ? setSelected(new Set(ids)) : sel.enter(ids))

  const drop = (ids) => {
    const gone = new Set(ids)
    setDrafts((list) => list.filter((x) => !gone.has(x.id)))
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !gone.has(Number(k)))))
  }

  const approveMany = async (list) => {
    if (!list.length) return
    if (!window.confirm(`Publish ${list.length} product${list.length === 1 ? '' : 's'} with the names and prices shown?`)) return
    setBusy(true)
    try {
      const items = list.map((d) => {
        const e = editOf(d)
        return { id: d.id, name: e.name, price: e.price, category_id: e.category_id || null }
      })
      const r = { approved: [], failed: [] }
      for (let i = 0; i < items.length; i += 80) {
        const part = await withRetry(() => api('/api/admin/drafts/approve', { method: 'POST', body: { items: items.slice(i, i + 80) } }))
        r.approved.push(...part.approved)
        r.failed.push(...part.failed)
      }
      drop(r.approved)
      if (!r.failed.length) sel.exit()
      if (r.failed.length) toast(`${r.approved.length} published, ${r.failed.length} need a look`, 'error')
      else toast(`${r.approved.length} published`)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const allChosen = drafts?.length > 0 && picked.length === drafts.length

  const deleteMany = async () => {
    if (!picked.length) return
    if (!window.confirm(`Delete ${picked.length} draft${picked.length === 1 ? '' : 's'} and their photos? This can't be undone.`)) return
    setBusy(true)
    try {
      const ids = picked.map((d) => d.id)
      const r = { deleted: [] }
      for (let i = 0; i < ids.length; i += 80) {
        const part = await withRetry(() => api('/api/admin/drafts/bulk', { method: 'POST', body: { action: 'delete', ids: ids.slice(i, i + 80) } }))
        r.deleted.push(...part.deleted)
      }
      drop(picked.map((d) => d.id))
      sel.exit()
      toast(`${r.deleted.length} deleted`)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar back title="Review drafts" right={drafts && <span className="text-xs text-muted">{drafts.length} waiting</span>} />
      <div ref={sel.containerRef} className="mx-auto max-w-lg px-4 pt-4 pb-24">
        {!drafts ? (
          <div className="flex justify-center py-20 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : drafts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-serif text-2xl text-wine-900">All checked ✨</p>
            <p className="mt-2 text-sm text-muted">Nothing is waiting for review.</p>
            <Link to="/" className="mt-6 inline-block rounded-full bg-wine px-6 py-3 text-sm font-medium text-white">Back to products</Link>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">
              Tick drafts to publish or delete them together, or approve one at a time. Tap Fix to edit everything by hand. Drafts stay hidden until approved.
            </p>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => (allChosen ? sel.exit() : pick(drafts.map((d) => d.id)))}
                className="rounded-full border border-line bg-white px-4 py-2 text-sm"
              >
                {allChosen ? 'Unselect all' : 'Select all'}
              </button>
              {ready.length > 0 && (
                <button
                  onClick={() => pick(ready.map((d) => d.id))}
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm"
                >
                  Select Ready ({ready.length})
                </button>
              )}
            </div>
            <ul className="space-y-3">
              {drafts.map((d) => (
                <DraftCard
                  key={d.id}
                  d={d}
                  edit={editOf(d)}
                  setEdit={setEdit(d.id)}
                  categories={categories}
                  selected={selected.has(d.id)}
                  onSelect={select}
                  onApproved={drop}
                  onDeleted={(id) => drop([id])}
                  videoReady={videoReady}
                />
              ))}
            </ul>
          </>
        )}
      </div>
      <SelectHeader sel={sel} />
      <SelectActions sel={sel}>
        <div className="flex gap-2">
          <button onClick={deleteMany} disabled={busy || !picked.length} className="rounded-full border border-red-300 px-5 py-3.5 text-sm text-red-600 disabled:opacity-40">
            Delete
          </button>
          <button
            onClick={() => approveMany(chosen)}
            disabled={busy || !chosen.length}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-wine py-3.5 font-medium text-white shadow-lg shadow-wine/30 disabled:opacity-50"
          >
            {busy && <Spinner />} Approve & publish {chosen.length}
          </button>
        </div>
        {chosen.length < picked.length && (
          <p className="pt-1.5 text-center text-xs text-amber-800">{picked.length - chosen.length} selected still need a name or price before publishing</p>
        )}
      </SelectActions>
    </>
  )
}
