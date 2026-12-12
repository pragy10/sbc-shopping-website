import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'

// Gallery-style selection, like the photo apps on Samsung and iPhone:
// - long-press an item to start selecting (short buzz)
// - keep the finger down and drag across items to select a whole run of them;
//   starting on an already-ticked item un-ticks the run instead; dragging back undoes
// - near the top or bottom edge the page scrolls by itself while dragging
// - while selecting, a tap ticks/unticks; a long-press + drag selects another run
// - the phone's Back button (or ✕) ends selecting instead of leaving the page
// - pinch on the grid to switch between bigger and smaller tiles (optional onPinch)
//
// Items are marked with data-sel-id="<id>". `order` is the list of ids as shown.

const HOLD_MS = 420
const HOLD_SELECTING_MS = 260
const MOVE_SLOP = 10
const EDGE = 90

export function useGallerySelect({ order, onPinch }) {
  const location = useLocation()
  const navigate = useNavigate()
  const selecting = Boolean(location.state?.selecting)
  const [selected, setSelected] = useState(() => new Set())
  const containerRef = useRef(null)
  const st = useRef({}) // gesture state, not rendered
  const live = useRef({})
  live.current = { order, selecting, selected, onPinch }

  // Opening the page fresh (e.g. after a reload) never starts in selection mode.
  useEffect(() => {
    if (location.state?.selecting) navigate(location.pathname + location.search, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Leaving selection mode (Back, ✕, Done) clears the ticks.
  useEffect(() => {
    if (!selecting) setSelected(new Set())
  }, [selecting])

  // Ids that disappeared (deleted, filtered out) drop out of the selection.
  useEffect(() => {
    setSelected((s) => {
      const keep = new Set(order)
      const next = new Set([...s].filter((id) => keep.has(id)))
      return next.size === s.size ? s : next
    })
  }, [order])

  const enter = useCallback(
    (initial = []) => {
      setSelected(new Set(initial))
      if (!live.current.selecting) navigate(location.pathname + location.search, { state: { ...(location.state || {}), selecting: true } })
    },
    [navigate, location],
  )
  // Going back one step removes the history entry that enter() added.
  const exit = useCallback(() => {
    if (live.current.selecting) navigate(-1)
  }, [navigate])

  const toggle = useCallback((id) => {
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }, [])

  const allSelected = order.length > 0 && order.every((id) => selected.has(id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(order))

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const g = st.current

    const idAt = (x, y) => {
      const hit = document.elementFromPoint(x, y)?.closest('[data-sel-id]')
      if (!hit || !el.contains(hit)) return null
      const raw = hit.getAttribute('data-sel-id')
      return live.current.order.find((id) => String(id) === raw) ?? null
    }

    const applyRange = (toId) => {
      if (toId == null || g.anchor == null) return
      const { order: ids } = live.current
      const a = ids.findIndex((id) => id === g.anchor)
      const b = ids.findIndex((id) => id === toId)
      if (a < 0 || b < 0) return
      const next = new Set(g.base)
      for (const id of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) g.adding ? next.add(id) : next.delete(id)
      setSelected(next)
    }

    const stopScroll = () => {
      cancelAnimationFrame(g.raf)
      g.raf = null
    }
    const autoScroll = () => {
      if (!g.dragging) return stopScroll()
      const y = g.last.y
      const bottomEdge = window.innerHeight - EDGE - 70 // stay above the action bar
      let dy = 0
      if (y < EDGE) dy = -Math.ceil((EDGE - y) / 6)
      else if (y > bottomEdge) dy = Math.ceil((y - bottomEdge) / 6)
      if (dy) {
        window.scrollBy(0, dy)
        applyRange(idAt(g.last.x, g.last.y))
      }
      g.raf = requestAnimationFrame(autoScroll)
    }

    const clearHold = () => {
      clearTimeout(g.timer)
      g.timer = null
    }

    const begin = (x, y, target) => {
      if (target.closest('input, textarea, select, [data-sel-ignore]')) return
      const id = target.closest('[data-sel-id]') && idAt(x, y)
      if (id == null) return
      g.start = { x, y }
      g.last = { x, y }
      g.downId = id
      g.moved = false
      clearHold()
      g.timer = setTimeout(() => {
        g.timer = null
        navigator.vibrate?.(25)
        const { selecting: sel, selected: cur } = live.current
        g.anchor = id
        g.adding = !sel || !cur.has(id)
        g.base = sel ? new Set(cur) : new Set()
        if (!sel) enter([id])
        else applyRange(id)
        g.dragging = true
        g.swallowClick = true
        g.raf = requestAnimationFrame(autoScroll)
      }, live.current.selecting ? HOLD_SELECTING_MS : HOLD_MS)
    }

    const move = (x, y, e) => {
      g.last = { x, y }
      if (g.dragging) {
        e.preventDefault() // keep the page from scrolling under the finger
        applyRange(idAt(x, y))
        return
      }
      if (g.timer && (Math.abs(x - g.start.x) > MOVE_SLOP || Math.abs(y - g.start.y) > MOVE_SLOP)) {
        clearHold() // it's a scroll, not a long-press
        g.moved = true
      }
    }

    const end = () => {
      clearHold()
      g.dragging = false
      stopScroll()
      if (g.swallowClick) setTimeout(() => (g.swallowClick = false), 450)
    }

    // Touch
    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        clearHold()
        const [a, b] = e.touches
        g.pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), done: false }
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      begin(t.clientX, t.clientY, e.target)
    }
    const onTouchMove = (e) => {
      if (e.touches.length === 2 && g.pinch) {
        const [a, b] = e.touches
        const ratio = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.pinch.d
        if (live.current.onPinch) e.preventDefault()
        if (!g.pinch.done && (ratio > 1.35 || ratio < 0.74)) {
          g.pinch.done = true
          live.current.onPinch?.(ratio > 1 ? 'bigger' : 'smaller')
        }
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      move(t.clientX, t.clientY, e)
    }
    const onTouchEnd = (e) => {
      if (e.touches.length === 0) g.pinch = null
      end()
    }

    // Mouse (computer): press and hold, then drag
    const onMouseDown = (e) => e.button === 0 && begin(e.clientX, e.clientY, e.target)
    const onMouseMove = (e) => (g.timer || g.dragging) && move(e.clientX, e.clientY, e)
    const onMouseUp = () => end()

    // A tap while selecting ticks the item instead of opening it.
    const onClick = (e) => {
      const item = e.target.closest('[data-sel-id]')
      if (g.swallowClick) {
        e.preventDefault()
        e.stopPropagation()
        g.swallowClick = false
        return
      }
      if (!live.current.selecting || !item || e.target.closest('input, textarea, select, [data-sel-ignore]')) return
      e.preventDefault()
      e.stopPropagation()
      const id = live.current.order.find((x) => String(x) === item.getAttribute('data-sel-id'))
      if (id != null) toggle(id)
    }
    const onContextMenu = (e) => e.target.closest('[data-sel-id]') && e.preventDefault()
    const onDragStart = (e) => e.target.closest('[data-sel-id]') && e.preventDefault()

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    el.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    el.addEventListener('click', onClick, true)
    el.addEventListener('contextmenu', onContextMenu)
    el.addEventListener('dragstart', onDragStart)
    return () => {
      clearHold()
      stopScroll()
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      el.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      el.removeEventListener('click', onClick, true)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('dragstart', onDragStart)
    }
  }, [enter, toggle])

  return { containerRef, selecting, selected, setSelected, toggle, enter, exit, allSelected, toggleAll }
}

// Round tick shown on every item while selecting.
export function SelectTick({ on, className = '' }) {
  return (
    <span
      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs shadow transition-colors ${on ? 'border-wine bg-wine text-white' : 'border-white bg-white/70 text-transparent'} ${className}`}
      aria-hidden="true"
    >
      ✓
    </span>
  )
}

// Replaces the top bar while selecting: ✕, "3 selected", and an All tick.
export function SelectHeader({ sel, label = 'selected' }) {
  if (!sel.selecting) return null
  return createPortal(
    <header className="animate-fade fixed inset-x-0 top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4">
        <button onClick={sel.exit} className="-ml-2 rounded-full p-2 text-wine" aria-label="Stop selecting">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
        <p className="flex-1 font-serif text-xl font-semibold">
          {sel.selected.size ? `${sel.selected.size} ${label}` : 'Select items'}
        </p>
        <button onClick={sel.toggleAll} className="flex flex-col items-center gap-0.5 text-[0.65rem] text-muted" aria-pressed={sel.allSelected}>
          <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${sel.allSelected ? 'border-wine bg-wine text-white' : 'border-muted/50 text-transparent'}`}>✓</span>
          All
        </button>
      </div>
    </header>,
    document.body,
  )
}

// Replaces the bottom tab bar while selecting.
export function SelectActions({ sel, children }) {
  if (!sel.selecting) return null
  return createPortal(
    <div className="pb-safe animate-fade fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper px-3 pt-2 shadow-[0_-8px_24px_rgba(0,0,0,0.06)]">
      <div className="mx-auto max-w-lg pb-2">{children}</div>
    </div>,
    document.body,
  )
}
