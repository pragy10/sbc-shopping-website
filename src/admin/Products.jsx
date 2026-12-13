import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLightbox } from '../components/Lightbox.jsx'
import { createPortal } from 'react-dom'
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { TopBar } from './AdminApp.jsx'
import { STATUS, Spinner, useToast } from './ui.jsx'
import { useGallerySelect, SelectTick, SelectHeader, SelectActions } from './selection.jsx'
import { lsGet, lsSet } from './persist.js'

const FILTERS = [
  ['all', 'All'],
  ['active', 'Visible'],
  ['soldout', 'Sold out'],
  ['hidden', 'Hidden'],
]

// How the product list is shown, like folder views on a computer. Remembered on this phone.
const VIEWS = [
  ['list', 'List', <path key="l" d="M4 6h16M4 12h16M4 18h16" />],
  ['small', 'Small icons', <path key="s" d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z" />],
  ['large', 'Large icons', <path key="g" d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />],
  ['gallery', 'Gallery', <path key="y" d="M4 4h16v12H4zM4 19h16" />],
]
// Group products by the day/month/year they were added, like Google Photos.
const GROUPS = [['none', 'Shop order'], ['day', 'Day'], ['month', 'Month'], ['year', 'Year']]
function groupKey(ts, by) {
  const d = new Date((ts || 0) * 1000)
  if (by === 'year') return String(d.getFullYear())
  if (by === 'month') return `${d.getFullYear()}-${d.getMonth()}`
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}
function groupLabel(ts, by) {
  const d = new Date((ts || 0) * 1000)
  if (by === 'year') return String(d.getFullYear())
  if (by === 'month') return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const today = new Date()
  const y = new Date(today)
  y.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

const GRID = {
  small: 'grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8',
  large: 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4',
  gallery: 'grid grid-cols-1 gap-5 sm:grid-cols-2',
}

// One product in the icon and gallery views. Selection (long-press, drag, tap) is handled by useGallerySelect.
// Tapping a product's photo opens it full screen (all its photos), with an Edit button.
function useViewProduct() {
  const viewer = useLightbox()
  const navigate = useNavigate()
  return (p) => (e) => {
    e.preventDefault()
    e.stopPropagation()
    viewer.open(p.images, 0, { title: p.name, action: { label: 'Edit', onClick: () => navigate(`/edit/${p.id}`, { replace: true }) } })
  }
}

function Tile({ p, view, selecting, selected }) {
  const view_ = useViewProduct()
  const s = STATUS[p.status]
  const img = view === 'gallery' ? p.images[0]?.url || p.images[0]?.thumb : p.images[0]?.thumb
  const body = (
    <>
      <div onClick={view_(p)} className={`relative cursor-zoom-in overflow-hidden bg-blush-100 ${view === 'gallery' ? 'aspect-[4/5] rounded-2xl' : view === 'large' ? 'aspect-square rounded-xl' : 'aspect-square rounded-lg'}`}>
         {img && <img src={img} alt="" draggable={false} loading="lazy" className={`h-full w-full ${view === 'gallery' ? 'object-contain bg-white' : 'object-cover'} ${p.status === 'hidden' ? 'opacity-50' : ''}`} />}
        {selecting && <SelectTick on={selected} className="absolute top-1.5 left-1.5" />}
        {selected && <span className="pointer-events-none absolute inset-0 bg-wine/15" />}
        {p.status !== 'active' && view !== 'small' && (
          <span className={`absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-[0.62rem] font-medium ${s.className}`}>{s.label}</span>
        )}
        {p.status !== 'active' && view === 'small' && <span className="absolute right-1 bottom-1 h-2.5 w-2.5 rounded-full bg-ink/60 ring-2 ring-white" title={s.label} />}
      </div>
      {view !== 'small' && (
        <div className={`${view === 'gallery' ? 'px-1 pt-2' : 'px-0.5 pt-1.5'} text-left`}>
          <p className={`truncate font-medium text-ink ${view === 'gallery' ? 'text-base' : 'text-xs'}`}>{p.name}</p>
          <p className={`text-wine ${view === 'gallery' ? 'text-sm' : 'text-xs'}`}>
            {rupees(p.final_price ?? p.price)}
            <span className="text-muted"> · {p.category_name || 'No category'}</span>
          </p>
        </div>
      )}
    </>
  )
  return (
    <li data-sel-id={p.id} aria-selected={selecting ? selected : undefined} className={`select-none transition-transform ${selected ? 'scale-[0.94]' : ''}`} style={{ WebkitTouchCallout: 'none' }}>
      <Link to={`/edit/${p.id}`} draggable={false} className="block">{body}</Link>
    </li>
  )
}

function Row({ p, onStatus, onDelete, selecting, selected }) {
  const [menu, setMenu] = useState(false)
  const view_ = useViewProduct()
  const s = STATUS[p.status]
  return (
    <li
      data-sel-id={p.id}
      aria-selected={selecting ? selected : undefined}
      style={{ WebkitTouchCallout: 'none' }}
      className={`relative flex select-none items-center gap-3 rounded-2xl p-2.5 shadow-sm ${selected ? 'bg-wine/10 ring-2 ring-wine' : 'bg-white'}`}
    >
      {selecting && <SelectTick on={selected} className="shrink-0 border-line" />}
      <Link to={`/edit/${p.id}`} draggable={false} className="flex min-w-0 flex-1 items-center gap-3">
        <img onClick={view_(p)} src={p.images[0]?.thumb} alt="" draggable={false} loading="lazy" className={`h-16 w-16 shrink-0 cursor-zoom-in rounded-xl bg-blush-100 object-cover ${p.status === 'hidden' ? 'opacity-50' : ''}`} />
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
          {p.category_name && <span className="mr-1.5 text-[0.68rem] text-muted">{p.category_name}</span>}
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[0.68rem] font-medium ${s.className}`}>{s.label}</span>
        </div>
      </Link>
      <button data-sel-ignore onClick={() => setMenu(!menu)} className={`rounded-full p-2 text-muted ${selecting ? 'hidden' : ''}`} aria-label="More actions">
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
  const catFilter = params.get('cat') || ''
  const [codes, setCodes] = useState([])
  const [reorder, setReorder] = useState(null)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState(0)
  const [view, setViewState] = useState(() => lsGet('sbc-products-view', 'list'))
  const setView = (v) => {
    setViewState(v)
    lsSet('sbc-products-view', v)
  }
  const [categories, setCategories] = useState([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [sheet, setSheet] = useState(null) // 'category' | 'status' while choosing a bulk change
  const [filtersOpen, setFiltersOpen] = useState(false)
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
    api('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {})
    api('/api/admin/drafts').then((d) => setPending(d.drafts.length)).catch(() => {})
  }, [])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (products || []).filter(
      (p) =>
        (filter === 'all' || p.status === filter) &&
        (!catFilter || (catFilter === 'none' ? !p.category_id : String(p.category_id) === catFilter)) &&
        (!codeFilter || (codeFilter === 'none' ? !p.code_group_id : String(p.code_group_id) === codeFilter)) &&
        (!term || p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)),
    )
  }, [products, filter, q, codeFilter, catFilter])

  const [groupBy, setGroupByState] = useState(() => lsGet('sbc-products-group', 'day'))
  const setGroupBy = (g) => {
    setGroupByState(g)
    lsSet('sbc-products-group', g)
  }
  // Code and category filters live in the address (?code=…&cat=…) so Metrics can link straight to them.
  const setParam = (name) => (v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(name, v)
    else next.delete(name)
    setParams(next, { replace: true })
  }
  const setCode = setParam('code')
  const setCatFilter = setParam('cat')
  // The filters in use, shown as removable chips under the search box.
  const activeFilters = [
    filter !== 'all' && { key: 'status', label: FILTERS.find(([k]) => k === filter)?.[1], clear: () => setFilter('all') },
    catFilter && {
      key: 'cat',
      label: catFilter === 'none' ? 'No category' : categories.find((c) => String(c.id) === catFilter)?.name || 'Category',
      clear: () => setCatFilter(''),
    },
    codeFilter && {
      key: 'code',
      label: codeFilter === 'none' ? 'No code' : `Code ${codes.find((c) => String(c.id) === codeFilter)?.code || ''}`,
      clear: () => setCode(''),
    },
  ].filter(Boolean)
  const clearFilters = () => {
    setFilter('all')
    setParams(new URLSearchParams(), { replace: true })
  }
  // How many products each choice in the Filters menu would show (other filters ignored).
  const counts = useMemo(() => {
    const c = { status: {}, cat: {}, code: {} }
    for (const p of products || []) {
      c.status[p.status] = (c.status[p.status] || 0) + 1
      const ck = p.category_id ? String(p.category_id) : 'none'
      c.cat[ck] = (c.cat[ck] || 0) + 1
      const gk = p.code_group_id ? String(p.code_group_id) : 'none'
      c.code[gk] = (c.code[gk] || 0) + 1
    }
    return c
  }, [products])

  // Sections in display order. "Shop order" is one section in the shop's own order.
  const sections = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: null, items: shown }]
    const sorted = [...shown].sort((a, b) => (b.created_at || 0) - (a.created_at || 0) || b.id - a.id)
    const out = []
    for (const p of sorted) {
      const k = groupKey(p.created_at, groupBy)
      if (out.at(-1)?.key !== k) out.push({ key: k, label: groupLabel(p.created_at, groupBy), items: [] })
      out.at(-1).items.push(p)
    }
    return out
  }, [shown, groupBy])

  // Pinch on the grid: fingers apart = bigger tiles, together = smaller (like a gallery app).
  const SIZES = ['small', 'large', 'gallery']
  const pinch = (dir) => {
    const cur = view === 'list' ? 1 : SIZES.indexOf(view)
    setView(SIZES[Math.max(0, Math.min(SIZES.length - 1, cur + (dir === 'bigger' ? 1 : -1)))])
  }
  // Only the first `limit` products are drawn; "Load more" adds more. Select all / a date's Select
  // still pick every matching product, including ones not drawn yet.
  const PAGE = 60
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [filter, q, codeFilter, catFilter, groupBy])
  const visibleSections = useMemo(() => {
    let left = limit
    const out = []
    for (const g of sections) {
      if (left <= 0) break
      out.push({ ...g, items: g.items.slice(0, left), total: g.items.length })
      left -= g.items.length
    }
    return out
  }, [sections, limit])

  const order = useMemo(() => sections.flatMap((g) => g.items.map((p) => p.id)), [sections])
  const sel = useGallerySelect({ order, onPinch: pinch })
  const { selecting, selected } = sel

  // Tick on a day/month/year header: select (or unselect) everything in it.
  const toggleGroup = (key) => {
    const ids = (sections.find((g) => g.key === key)?.items || []).map((p) => p.id)
    if (!selecting) return sel.enter(ids)
    const all = ids.every((id) => selected.has(id))
    sel.setSelected((cur) => {
      const n = new Set(cur)
      for (const id of ids) all ? n.delete(id) : n.add(id)
      return n
    })
  }

  // One change for every ticked product: category, show/hide/sold out, or delete.
  const bulk = async (action, extra, done) => {
    const ids = [...selected]
    setSheet(null)
    if (!ids.length) return
    if (action === 'delete' && !window.confirm(`Delete ${ids.length} product${ids.length === 1 ? '' : 's'} for good? Their photos are deleted too. This can't be undone.`)) return
    setBulkBusy(true)
    try {
      // The server takes up to 90 at a time, so big selections go in parts.
      for (let i = 0; i < ids.length; i += 80) {
        await api('/api/admin/products/bulk', { method: 'POST', body: { action, ids: ids.slice(i, i + 80), ...extra } })
      }
      const set = new Set(ids)
      if (action === 'delete') setProducts((list) => list.filter((p) => !set.has(p.id)))
      if (action === 'status') setProducts((list) => list.map((p) => (set.has(p.id) ? { ...p, status: extra.status } : p)))
      if (action === 'category') {
        const c = categories.find((x) => String(x.id) === String(extra.category_id))
        setProducts((list) => list.map((p) => (set.has(p.id) ? { ...p, category_id: c?.id ?? null, category_name: c?.name ?? null, category_slug: c?.slug ?? null } : p)))
      }
      toast(done(ids.length))
      sel.exit()
    } catch (e) {
      toast(e.message, 'error')
      load()
    } finally {
      setBulkBusy(false)
    }
  }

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
      <TopBar title="Products" />
      <div ref={sel.containerRef} className={`mx-auto px-4 pt-4 ${view === 'list' ? 'max-w-lg' : 'max-w-4xl'}`}>
        {pending > 0 && (
          <Link to="/review" className="mb-3 flex items-center justify-between rounded-2xl bg-wine px-4 py-3.5 text-white shadow-sm">
            <span className="text-sm font-medium">{pending} coded photo{pending === 1 ? '' : 's'} waiting for review</span>
            <span className="text-sm">Review →</span>
          </Link>
        )}
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or code"
            className="min-w-0 flex-1 rounded-full border border-line bg-white px-5 py-3 text-base outline-none focus:border-wine"
          />
          <button
            onClick={() => setFiltersOpen(true)}
            className={`relative flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm ${activeFilters.length ? 'border-wine bg-wine text-white' : 'border-line bg-white text-ink'}`}
            aria-label="Filters"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            Filters{activeFilters.length ? ` · ${activeFilters.length}` : ''}
          </button>
        </div>

        {activeFilters.length > 0 && (
          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
            {activeFilters.map((f) => (
              <button key={f.key} onClick={f.clear} className="shrink-0 rounded-full bg-wine/10 px-3 py-1.5 text-xs text-wine">
                {f.label} ✕
              </button>
            ))}
            <button onClick={clearFilters} className="shrink-0 px-2 py-1.5 text-xs text-muted underline">Clear all</button>
          </div>
        )}

        {products?.length > 0 && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-xs text-muted">{shown.length} product{shown.length === 1 ? '' : 's'}</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setView(VIEWS[(VIEWS.findIndex(([k]) => k === view) + 1) % VIEWS.length][0])}
                className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs text-ink"
                aria-label={`View: ${VIEWS.find(([k]) => k === view)?.[1]}. Tap to change`}
                title="Change view (or pinch)"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">{VIEWS.find(([k]) => k === view)?.[2]}</svg>
                {VIEWS.find(([k]) => k === view)?.[1]}
              </button>
              <button data-sel-ignore onClick={() => sel.enter()} title="Or long-press a product" className="rounded-full border border-wine px-4 py-2 text-xs text-wine">Select</button>
            </div>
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
          <>
            {visibleSections.map((g) => {
              const all = selecting && sections.find((x) => x.key === g.key).items.every((p) => selected.has(p.id))
              return (
                <section key={g.key}>
                  {g.label && (
                    <div className="sticky top-14 z-[5] -mx-4 mt-3 flex items-center gap-2 bg-paper/95 px-4 py-2 backdrop-blur">
                      <button
                        onClick={() => toggleGroup(g.key)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        aria-label={`Select all from ${g.label}`}
                      >
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[0.6rem] ${all ? 'border-wine bg-wine text-white' : selecting ? 'border-muted/60 text-transparent' : 'border-transparent text-transparent'}`}>✓</span>
                        <span className="truncate font-serif text-lg font-semibold text-wine-900">{g.label}</span>
                        <span className="shrink-0 text-xs text-muted">{g.total}</span>
                      </button>
                      {!selecting && (
                        <button onClick={() => toggleGroup(g.key)} className="shrink-0 text-xs font-medium text-gold">
                          Select
                        </button>
                      )}
                    </div>
                  )}
                  {view === 'list' ? (
                    <ul className="mt-2 space-y-2">
                      {g.items.map((p) => (
                        <Row key={p.id} p={p} onStatus={setStatus} onDelete={remove} selecting={selecting} selected={selected.has(p.id)} />
                      ))}
                    </ul>
                  ) : (
                    <ul className={`mt-2 ${GRID[view]}`}>
                      {g.items.map((p) => (
                        <Tile key={p.id} p={p} view={view} selecting={selecting} selected={selected.has(p.id)} />
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
            {shown.length > limit && (
              <div className="py-6 text-center">
                <p className="mb-2 text-xs text-muted">Showing {limit} of {shown.length}</p>
                <button data-sel-ignore onClick={() => setLimit((n) => n + PAGE)} className="rounded-full border border-wine px-6 py-2.5 text-sm text-wine">
                  Load more
                </button>
              </div>
            )}
            {!shown.length && <p className="py-10 text-center text-sm text-muted">Nothing matches.</p>}
            {shown.length > 1 && !selecting && (
              <p className="py-6 text-center text-xs text-muted">Tip: long-press a product to select, then drag across others. Tap a date's Select to pick that whole day. Pinch to resize.</p>
            )}
          </>
        )}
      </div>

      <SelectHeader sel={sel} />
      <SelectActions sel={sel}>
        <div className="grid grid-cols-3 gap-1">
          {[
            ['category', 'Category', <path key="c" d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8-9 9-8-8z" strokeLinejoin="round" />],
            ['status', 'Show / hide', <path key="s" d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />],
            ['delete', 'Delete', <path key="d" d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" strokeLinejoin="round" />],
          ].map(([k, label, icon]) => (
            <button
              key={k}
              disabled={bulkBusy || !selected.size}
              onClick={() => (k === 'delete' ? bulk('delete', {}, (n) => `${n} deleted`) : setSheet(k))}
              className={`flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium disabled:opacity-35 ${k === 'delete' ? 'text-red-600' : 'text-ink'}`}
            >
              {bulkBusy && k === 'delete' ? (
                <Spinner className="h-6 w-6" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">{icon}</svg>
              )}
              {label}
            </button>
          ))}
        </div>
      </SelectActions>
      {sheet &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end bg-ink/40" onClick={() => setSheet(null)}>
            <div className="pb-safe animate-fade mx-auto w-full max-w-lg rounded-t-3xl bg-paper p-4" onClick={(e) => e.stopPropagation()}>
              <p className="mb-2 px-2 font-serif text-lg font-semibold">
                {sheet === 'category' ? `Move ${selected.size} to…` : `${selected.size} product${selected.size === 1 ? '' : 's'}`}
              </p>
              <div className="max-h-[60vh] overflow-y-auto">
                {(sheet === 'category'
                  ? [...categories.map((c) => [String(c.id), c.name]), ['', 'No category']]
                  : [['active', 'Show in shop'], ['hidden', 'Hide from shop'], ['soldout', 'Mark sold out']]
                ).map(([v, label]) => (
                  <button
                    key={v || 'none'}
                    onClick={() =>
                      sheet === 'category'
                        ? bulk('category', { category_id: v }, (n) => `${n} moved to ${v ? label : 'no category'}`)
                        : bulk('status', { status: v }, (n) => `${n} ${v === 'active' ? 'now visible' : v === 'hidden' ? 'hidden' : 'marked sold out'}`)
                    }
                    className="block w-full rounded-xl px-3 py-3.5 text-left text-base hover:bg-blush-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={() => setSheet(null)} className="mt-2 w-full rounded-full border border-line py-3 text-sm">Cancel</button>
            </div>
          </div>,
          document.body,
        )}
      {filtersOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end bg-ink/40" onClick={() => setFiltersOpen(false)}>
            <div className="pb-safe animate-fade mx-auto flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-paper" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between px-5 pb-2 pt-4">
                <p className="font-serif text-xl font-semibold text-wine-900">Filters</p>
                {activeFilters.length > 0 && <button onClick={clearFilters} className="text-sm text-muted underline">Clear all</button>}
              </div>
              <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4">
                <FilterGroup
                  title="Show"
                  value={filter}
                  onChange={setFilter}
                  options={FILTERS.map(([k, label]) => [k, label, k === 'all' ? products?.length || 0 : counts.status[k] || 0])}
                />
                {categories.length > 0 && (
                  <FilterGroup
                    title="Category"
                    value={catFilter}
                    onChange={setCatFilter}
                    options={[['', 'All'], ...categories.map((c) => [String(c.id), c.name, counts.cat[String(c.id)] || 0]), ['none', 'No category', counts.cat.none || 0]]}
                  />
                )}
                {codes.length > 0 && (
                  <FilterGroup
                    title="Code"
                    value={codeFilter}
                    onChange={setCode}
                    options={[['', 'All'], ...codes.map((c) => [String(c.id), c.code, counts.code[String(c.id)] || 0]), ['none', 'No code', counts.code.none || 0]]}
                  />
                )}
                <FilterGroup title="Group by date added" value={groupBy} onChange={setGroupBy} options={GROUPS} />
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">Shop order</p>
                  <button
                    onClick={() => {
                      setFiltersOpen(false)
                      setReorder(products)
                    }}
                    disabled={!products?.length}
                    className="w-full rounded-xl border border-line bg-white px-4 py-3 text-left text-sm disabled:opacity-40"
                  >
                    Change the order products show in the shop →
                  </button>
                </div>
              </div>
              <div className="border-t border-line px-5 py-3">
                <button onClick={() => setFiltersOpen(false)} className="w-full rounded-full bg-wine py-3.5 text-sm font-medium text-white">
                  Show {shown.length} product{shown.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

// One section of the Filters menu: a title and a row of choices, with counts.
function FilterGroup({ title, value, onChange, options }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(([k, label, n]) => (
          <button
            key={k || 'all'}
            onClick={() => onChange(k)}
            className={`rounded-full border px-3.5 py-2 text-sm ${value === k ? 'border-wine bg-wine text-white' : 'border-line bg-white text-ink'}`}
          >
            {label}
            {n !== undefined && <span className={`ml-1.5 text-xs ${value === k ? 'text-white/75' : 'text-muted'}`}>{n}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
