import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { TopBar } from './AdminApp.jsx'
import { Field, inputClass, Spinner, useToast } from './ui.jsx'
import { uploadPhoto } from './images.js'
import { useLightbox } from '../components/Lightbox.jsx'
import { lsGet, lsSet, lsDel, uuid, withRetry } from './persist.js'

const blank = { name: '', place: '', rating: 5, text: '', photo_key: null, thumb_key: null, thumb: null, visible: 1 }
const DRAFT_KEY = 'sbc-review-form'

function StarPicker({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} onClick={() => onChange(i)} className="p-1 text-gold">
          <svg viewBox="0 0 20 20" className="h-8 w-8" fill={i <= value ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2">
            <path d="M10 1.8l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 14.2 5 17l1.2-5.6L2 7.6l5.6-.6z" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </div>
  )
}

function ReviewForm({ initial, onClose, onSaved }) {
  const toast = useToast()
  const isEdit = Boolean(initial?.id)
  // A new review being typed is kept on the phone, so a reload doesn't lose it.
  const [f, setF] = useState(() => (isEdit ? { ...blank, ...initial } : { ...blank, ...lsGet(DRAFT_KEY, {}) }))
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const file = useRef(null)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  useEffect(() => {
    if (!isEdit) lsSet(DRAFT_KEY, f)
  }, [f, isEdit])

  const pickPhoto = async (picked) => {
    if (!picked) return
    setUploading(true)
    try {
      const up = await withRetry(() => uploadPhoto(picked, uuid()))
      setF((x) => ({ ...x, photo_key: up.key, thumb_key: up.thumb_key, thumb: up.thumb }))
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...f, visible: Boolean(Number(f.visible)) }
      if (isEdit) await withRetry(() => api(`/api/admin/reviews/${initial.id}`, { method: 'PUT', body }))
      else await withRetry(() => api('/api/admin/reviews', { method: 'POST', body }))
      if (!isEdit) lsDel(DRAFT_KEY)
      toast(isEdit ? 'Review saved' : 'Review added')
      onSaved()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-wine-900/30" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="animate-fade max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-5 pb-safe">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEdit ? 'Edit review' : 'New review'}</h2>
          <button type="button" onClick={onClose} className="p-2 text-muted" aria-label="Close">✕</button>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Customer name" required>
              <input value={f.name} onChange={set('name')} required maxLength={60} placeholder="e.g. Priya" className={inputClass} />
            </Field>
            <Field label="City" hint="Optional">
              <input value={f.place} onChange={set('place')} maxLength={60} placeholder="e.g. Chennai" className={inputClass} />
            </Field>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Rating</p>
            <StarPicker value={Number(f.rating)} onChange={(v) => setF((x) => ({ ...x, rating: v }))} />
          </div>
          <Field label="What they said" required>
            <textarea value={f.text} onChange={set('text')} required rows={4} maxLength={1500} placeholder="Paste or type the customer's message" className={inputClass} />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium">Photo <span className="text-xs font-normal text-muted">(optional: customer wearing it, or a chat screenshot)</span></p>
            {f.thumb || f.thumb_key ? (
              <div className="flex items-center gap-3">
                <img src={f.thumb || `/img/${f.thumb_key}`} alt="" className="h-20 w-20 rounded-xl object-cover" />
                <button type="button" onClick={() => setF((x) => ({ ...x, photo_key: null, thumb_key: null, thumb: null }))} className="text-sm text-red-600">Remove photo</button>
              </div>
            ) : (
              <button type="button" onClick={() => file.current?.click()} disabled={uploading} className="flex items-center gap-2 rounded-xl border border-dashed border-wine/40 bg-white px-4 py-3 text-sm text-wine">
                {uploading && <Spinner className="h-4 w-4" />} {uploading ? 'Uploading…' : 'Add a photo'}
              </button>
            )}
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files[0]); e.target.value = '' }} />
          </div>
          <label className="flex items-center justify-between rounded-xl bg-white px-4 py-3.5">
            <span className="text-sm font-medium">Show on the website</span>
            <input type="checkbox" checked={Boolean(Number(f.visible))} onChange={(e) => setF((x) => ({ ...x, visible: e.target.checked ? 1 : 0 }))} className="h-6 w-6 accent-wine" />
          </label>
        </div>
        <button disabled={busy || uploading || !f.name.trim() || !f.text.trim()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white disabled:opacity-50">
          {busy && <Spinner />} {isEdit ? 'Save' : 'Add review'}
        </button>
      </form>
    </div>
  )
}

export default function Reviews() {
  const toast = useToast()
  const viewer = useLightbox()
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(null)

  const load = () => api('/api/admin/reviews').then((d) => setList(d.reviews)).catch((e) => toast(e.message, 'error'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  const toggle = async (r) => {
    setList((l) => l.map((x) => (x.id === r.id ? { ...x, visible: r.visible ? 0 : 1 } : x)))
    await api(`/api/admin/reviews/${r.id}`, { method: 'PUT', body: { visible: !r.visible } }).catch((e) => { toast(e.message, 'error'); load() })
  }
  const remove = async (r) => {
    if (!window.confirm(`Delete the review from ${r.name}?`)) return
    await api(`/api/admin/reviews/${r.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'))
    load()
  }

  return (
    <>
      <TopBar title="Reviews" right={<button onClick={() => setEditing({})} className="rounded-full bg-wine px-4 py-2 text-sm font-medium text-white">+ New</button>} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <p className="mb-4 text-sm text-muted">Customer reviews show on the website's Reviews page, and the newest three on the home page.</p>
        {!list ? (
          <div className="flex justify-center py-16 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center">
            <p className="font-serif text-xl text-wine-900">No reviews yet</p>
            <p className="mt-1 text-sm text-muted">Copy a happy customer's WhatsApp message into a review.</p>
            <button onClick={() => setEditing({})} className="mt-4 rounded-full bg-wine px-6 py-3 text-sm font-medium text-white">Add the first review</button>
          </div>
        ) : (
          <ul className="space-y-2">
            {list.map((r) => (
              <li key={r.id} className={`rounded-2xl bg-white p-4 shadow-sm ${r.visible ? '' : 'opacity-60'}`}>
                <div className="flex gap-3">
                  {r.thumb && <img onClick={() => viewer.open([{ url: r.photo, thumb: r.thumb }], 0, { title: r.name })} src={r.thumb} alt="" className="h-14 w-14 shrink-0 cursor-zoom-in rounded-lg object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {r.name}
                      {r.place && <span className="text-sm font-normal text-muted"> · {r.place}</span>}
                      <span className="ml-2 text-sm text-gold">{'★'.repeat(r.rating)}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-ink/80">{r.text}</p>
                    {!r.visible && <p className="mt-1 text-xs text-muted">Hidden from the website</p>}
                  </div>
                </div>
                <div className="mt-2 flex justify-end gap-1 text-sm">
                  <button onClick={() => toggle(r)} className="px-3 py-1.5 text-wine">{r.visible ? 'Hide' : 'Show'}</button>
                  <button onClick={() => setEditing(r)} className="px-3 py-1.5 text-wine">Edit</button>
                  <button onClick={() => remove(r)} className="px-3 py-1.5 text-red-600">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing && <ReviewForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </>
  )
}
