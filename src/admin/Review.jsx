import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { inputClass, Spinner, useToast } from './ui.jsx'

const BADGE = {
  ready: ['Ready', 'bg-emerald-100 text-emerald-800'],
  check: ['Please check', 'bg-amber-100 text-amber-900'],
  none: ['No code found', 'bg-ink/10 text-ink'],
}

function DraftCard({ d, categories, onApproved, onDeleted }) {
  const toast = useToast()
  const b = d.price_breakdown || { status: 'none', steps: [], warnings: [] }
  const [name, setName] = useState(d.name)
  const [price, setPrice] = useState(d.price ? String(d.price) : '')
  const [categoryId, setCategoryId] = useState(d.category_id || '')
  const [busy, setBusy] = useState(false)
  const [big, setBig] = useState(false)
  const changed = b.price != null && price !== '' && Number(price) !== Number(b.price)

  const approve = async () => {
    setBusy(true)
    try {
      await api(`/api/admin/drafts/${d.id}`, { method: 'POST', body: { name, price, category_id: categoryId || null } })
      toast(`${name} is live`)
      onApproved(d.id)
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
    <li className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="flex gap-3 p-3">
        <button onClick={() => setBig(!big)} className="shrink-0" aria-label="Enlarge photo">
          <img src={d.images[0]?.thumb} alt="" className="h-28 w-28 rounded-xl bg-blush-100 object-cover" />
        </button>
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
      <div className="space-y-2 border-t border-line p-3">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Name" className={`${inputClass} py-3`} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="Price ₹" className={`${inputClass} py-3`} />
            {changed && <p className="mt-0.5 text-[0.7rem] text-amber-800">Calculated: {rupees(b.price)}</p>}
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${inputClass} py-3`}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button onClick={approve} disabled={busy || !name.trim() || !(Number(price) > 0)} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-wine py-3 text-sm font-medium text-white disabled:opacity-50">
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
  const [busy, setBusy] = useState(false)

  const load = () => api('/api/admin/drafts').then((d) => setDrafts(d.drafts)).catch((e) => toast(e.message, 'error'))
  useEffect(() => {
    load()
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const drop = (id) => setDrafts((list) => list.filter((x) => x.id !== id))
  const ready = (drafts || []).filter((d) => d.price_breakdown?.status === 'ready' && d.price > 0)

  const approveReady = async () => {
    if (!window.confirm(`Publish all ${ready.length} drafts marked Ready, with their suggested names and calculated prices?`)) return
    setBusy(true)
    try {
      const r = await api('/api/admin/drafts/approve-ready', { method: 'POST' })
      toast(`${r.approved} published`)
      await load()
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar back title="Review drafts" right={drafts && <span className="text-xs text-muted">{drafts.length} waiting</span>} />
      <div className="mx-auto max-w-lg px-4 pt-4">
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
              Check the code and price on each photo. Approve to put it in the shop, or tap Fix to edit everything by hand. Drafts stay hidden until approved.
            </p>
            {ready.length > 1 && (
              <button onClick={approveReady} disabled={busy} className="mb-3 flex w-full items-center justify-center gap-2 rounded-full border border-wine bg-white py-3 text-sm font-medium text-wine">
                {busy && <Spinner className="h-4 w-4" />} Approve all {ready.length} marked Ready
              </button>
            )}
            <ul className="space-y-3">
              {drafts.map((d) => (
                <DraftCard key={d.id} d={d} categories={categories} onApproved={drop} onDeleted={drop} />
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
