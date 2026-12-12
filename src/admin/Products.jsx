import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { STATUS, Spinner, useToast } from './ui.jsx'
import AiUsage, { useAiUsage } from './AiUsage.jsx'

const FILTERS = [
  ['all', 'All'],
  ['active', 'Visible'],
  ['soldout', 'Sold out'],
  ['hidden', 'Hidden'],
]

function Row({ p, onStatus, onDelete }) {
  const [menu, setMenu] = useState(false)
  const s = STATUS[p.status]
  return (
    <li className="relative flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm">
      <Link to={`/edit/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <img src={p.images[0]?.thumb} alt="" className={`h-16 w-16 shrink-0 rounded-xl bg-blush-100 object-cover ${p.status === 'hidden' ? 'opacity-50' : ''}`} />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">
            {p.group && <span className="mr-1.5 rounded bg-gold-100 px-1.5 py-0.5 text-[0.68rem] font-semibold text-gold">{p.group.code}</span>}
            {p.name}
          </p>
          <p className="text-sm text-wine">
            {rupees(p.final_price ?? p.price)}
            {p.discount_label && <span className="ml-1.5 text-xs text-muted line-through">{rupees(p.price)}</span>}
            {p.discount_label && <span className="ml-1.5 text-xs text-gold">{p.discount_label}</span>}
            <span className="text-xs text-muted"> · {p.code}</span>
          </p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[0.68rem] font-medium ${s.className}`}>{s.label}</span>
        </div>
      </Link>
      <button onClick={() => setMenu(!menu)} className="rounded-full p-2 text-muted" aria-label="More actions">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
      </button>
      {menu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
          <div className="animate-fade absolute top-12 right-2 z-20 w-48 overflow-hidden rounded-2xl border border-line bg-white text-sm shadow-xl">
            {Object.entries(STATUS)
              .filter(([k]) => k !== p.status)
              .map(([k, v]) => (
                <button key={k} onClick={() => { setMenu(false); onStatus(p, k) }} className="block w-full px-4 py-3 text-left hover:bg-blush-50">
                  {k === 'active' ? 'Show in shop' : k === 'hidden' ? 'Hide from shop' : 'Mark sold out'}
                  <span className="sr-only"> ({v.label})</span>
                </button>
              ))}
            <a href={`/product/${p.slug}`} target="_blank" rel="noopener" className="block border-t border-line px-4 py-3 hover:bg-blush-50">
              View in shop
            </a>
            <button onClick={() => { setMenu(false); onDelete(p) }} className="block w-full border-t border-line px-4 py-3 text-left text-red-600 hover:bg-red-50">
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  )
}

function SortableRow({ p }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm ${isDragging ? 'relative z-10 shadow-xl ring-2 ring-gold' : ''}`}
    >
      <img src={p.images[0]?.thumb} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-blush-100 object-cover" />
      <p className="min-w-0 flex-1 truncate text-sm">{p.name}</p>
      <button {...attributes} {...listeners} className="touch-none rounded-lg p-3 text-muted" aria-label={`Drag ${p.name}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          {[6, 12, 18].flatMap((y) => [<circle key={`a${y}`} cx="9" cy={y} r="1.6" />, <circle key={`b${y}`} cx="15" cy={y} r="1.6" />])}
        </svg>
      </button>
    </li>
  )
}

export default function Products({ onLogout }) {
  const toast = useToast()
  const [products, setProducts] = useState(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const codeFilter = params.get('code') || ''
  const [codes, setCodes] = useState([])
  const [reorder, setReorder] = useState(null)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState(0)
  const [usage] = useAiUsage()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const load = () =>
    api('/api/admin/products')
      .then((d) => setProducts(d.products))
      .catch((e) => (e.status === 401 ? onLogout() : toast(e.message, 'error')))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load()
    api('/api/admin/codes').then((d) => setCodes(d.codes)).catch(() => {})
    api('/api/admin/drafts').then((d) => setPending(d.drafts.length)).catch(() => {})
  }, [])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (products || []).filter(
      (p) =>
        (filter === 'all' || p.status === filter) &&
        (!codeFilter || (codeFilter === 'none' ? !p.code_group_id : String(p.code_group_id) === codeFilter)) &&
        (!term || p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)),
    )
  }, [products, filter, q, codeFilter])

  const setStatus = async (p, status) => {
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, status } : x)))
    try {
      await api(`/api/admin/products/${p.id}`, { method: 'PUT', body: { status } })
      toast(status === 'active' ? 'Now visible in the shop' : status === 'hidden' ? 'Hidden from the shop' : 'Marked sold out')
    } catch (e) {
      toast(e.message, 'error')
      load()
    }
  }

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}" (${p.code}) for good? Its photos are deleted too. This can't be undone.`)) return
    setProducts((list) => list.filter((x) => x.id !== p.id))
    try {
      await api(`/api/admin/products/${p.id}`, { method: 'DELETE' })
      toast('Deleted')
    } catch (e) {
      toast(e.message, 'error')
      load()
    }
  }

  const saveOrder = async () => {
    setSaving(true)
    try {
      await api('/api/admin/reorder', { method: 'POST', body: { ids: reorder.map((p) => p.id) } })
      setProducts(reorder)
      setReorder(null)
      toast('Order saved')
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }


  if (reorder) {
    return (
      <>
        <TopBar
          title="Drag to reorder"
          right={<button onClick={() => setReorder(null)} className="text-sm text-muted">Cancel</button>}
        />
        <div className="mx-auto max-w-lg px-4 pt-4">
          <p className="mb-3 text-sm text-muted">Hold the dots and drag. The top item shows first in the shop.</p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (over && active.id !== over.id) {
                setReorder((list) => arrayMove(list, list.findIndex((p) => p.id === active.id), list.findIndex((p) => p.id === over.id)))
              }
            }}
          >
            <SortableContext items={reorder.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">{reorder.map((p) => <SortableRow key={p.id} p={p} />)}</ul>
            </SortableContext>
          </DndContext>
          <button onClick={saveOrder} disabled={saving} className="sticky bottom-28 mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white shadow-lg disabled:opacity-60">
            {saving && <Spinner />} Save order
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar
        title="Products"
        right={
          <div className="flex items-center gap-1">
            <a href="/" target="_blank" rel="noopener" className="rounded-full px-3 py-2 text-sm text-wine">Shop ↗</a>
            <Link to="/settings" className="rounded-full p-2 text-muted" aria-label="Settings">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </Link>
          </div>
        }
      />
      <div className="mx-auto max-w-lg px-4 pt-4">
        {pending > 0 && (
          <Link to="/review" className="mb-3 flex items-center justify-between rounded-2xl bg-wine px-4 py-3.5 text-white shadow-sm">
            <span className="text-sm font-medium">{pending} coded photo{pending === 1 ? '' : 's'} waiting for review</span>
            <span className="text-sm">Review →</span>
          </Link>
        )}
        <div className="mb-3">
          <AiUsage usage={usage} compact />
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or code"
          className="w-full rounded-full border border-line bg-white px-5 py-3 text-base outline-none focus:border-wine"
        />
        <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm ${filter === k ? 'bg-wine text-white' : 'bg-white text-ink'}`}
            >
              {label}
              {products && <span className="ml-1 opacity-60">{k === 'all' ? products.length : products.filter((p) => p.status === k).length}</span>}
            </button>
          ))}
          {products?.length > 1 && (
            <button onClick={() => setReorder(products)} className="ml-auto shrink-0 rounded-full px-3 py-2 text-sm font-medium text-gold">
              Reorder
            </button>
          )}
        </div>

        {codes.length > 0 && (
          <div className="no-scrollbar mt-2 flex items-center gap-2 overflow-x-auto">
            <span className="shrink-0 text-xs text-muted">Code</span>
            {[['', 'All'], ...codes.map((c) => [String(c.id), c.code]), ['none', 'No code']].map(([id, label]) => (
              <button
                key={id || 'all'}
                onClick={() => setParams(id ? { code: id } : {}, { replace: true })}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${codeFilter === id ? 'bg-gold text-white' : 'bg-white text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {!products ? (
          <div className="flex justify-center py-20 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-serif text-2xl text-wine-900">No products yet</p>
            <p className="mt-2 text-sm text-muted">Tap the + button to add your first piece.</p>
            <Link to="/add" className="mt-6 inline-block rounded-full bg-wine px-6 py-3 text-sm font-medium text-white">Add a product</Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {shown.map((p) => <Row key={p.id} p={p} onStatus={setStatus} onDelete={remove} />)}
            {!shown.length && <p className="py-10 text-center text-sm text-muted">Nothing matches.</p>}
          </ul>
        )}
      </div>
    </>
  )
}
