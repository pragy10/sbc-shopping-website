import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'

// Full-screen photo viewer, like a phone's gallery:
// swipe left/right between photos, pinch or double-tap to zoom (drag to look around),
// tap ✕, press the phone's Back button, or swipe down to close. Arrow keys and Esc on a computer.
//
// Use: const view = useLightbox(); view.open(images, index, { title, action })
// images: [{ url, thumb }]. `action` is an optional button, e.g. { label: 'Edit', onClick }.

const LightboxContext = createContext(null)

export function LightboxProvider({ children }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [view, setView] = useState(null)
  const isOpen = Boolean(view && location.state?.lightbox)

  // Back button (or anything that leaves the history entry) closes the viewer.
  const wasOpen = useRef(false)
  useEffect(() => {
    const now = Boolean(location.state?.lightbox)
    if (wasOpen.current && !now) setView(null)
    wasOpen.current = now
  }, [location.state])

  // A reload never reopens a stale viewer.
  useEffect(() => {
    if (location.state?.lightbox) navigate(location.pathname + location.search, { replace: true, state: { ...location.state, lightbox: false } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const open = useCallback(
    (images, index = 0, opts = {}) => {
      const list = (images || []).filter((im) => im?.url || im?.thumb)
      if (!list.length) return
      setView({ images: list, index: Math.min(Math.max(0, index), list.length - 1), ...opts })
      navigate(location.pathname + location.search, { state: { ...(location.state || {}), lightbox: true } })
    },
    [navigate, location],
  )
  const close = useCallback(() => navigate(-1), [navigate])

  return (
    <LightboxContext.Provider value={open}>
      {children}
      {isOpen && createPortal(<Viewer {...view} onClose={close} />, document.body)}
    </LightboxContext.Provider>
  )
}

export function useLightbox() {
  const open = useContext(LightboxContext)
  return { open: open || (() => {}) }
}

function Slide({ im, active, onZoomChange, onSwipeDown }) {
  const box = useRef(null)
  const [scale, setScale] = useState(1)
  const g = useRef({})
  const scaleRef = useRef(scale)
  scaleRef.current = scale
  const src = im.url || im.thumb

  useEffect(() => {
    if (!active && scale !== 1) setScale(1)
  }, [active, scale])
  useEffect(() => onZoomChange?.(scale > 1), [scale, onZoomChange])

  // Keep the point under the fingers in place while zooming.
  const zoomTo = (next, cx, cy) => {
    const el = box.current
    if (!el) return
    const clamped = Math.min(4, Math.max(1, next))
    const r = el.getBoundingClientRect()
    const px = (el.scrollLeft + (cx - r.left)) / scaleRef.current
    const py = (el.scrollTop + (cy - r.top)) / scaleRef.current
    setScale(clamped)
    requestAnimationFrame(() => {
      el.scrollLeft = px * clamped - (cx - r.left)
      el.scrollTop = py * clamped - (cy - r.top)
    })
  }

  useEffect(() => {
    const el = box.current
    if (!el) return
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const onStart = (e) => {
      if (e.touches.length === 2) {
        g.current.pinch = { d: dist(e.touches), s: scaleRef.current }
      } else if (e.touches.length === 1) {
        const t = e.touches[0]
        const now = Date.now()
        // Double-tap: zoom in to 2.5× there, or back out.
        if (g.current.lastTap && now - g.current.lastTap.t < 300 && Math.abs(t.clientX - g.current.lastTap.x) < 30) {
          e.preventDefault()
          zoomTo(scaleRef.current > 1 ? 1 : 2.5, t.clientX, t.clientY)
          g.current.lastTap = null
          return
        }
        g.current.lastTap = { t: now, x: t.clientX }
        g.current.down = { x: t.clientX, y: t.clientY }
      }
    }
    const onMove = (e) => {
      if (e.touches.length === 2 && g.current.pinch) {
        e.preventDefault()
        const [a, b] = e.touches
        zoomTo((g.current.pinch.s * dist(e.touches)) / g.current.pinch.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
      }
    }
    const onEnd = (e) => {
      if (e.touches.length < 2) g.current.pinch = null
      const d = g.current.down
      const t = e.changedTouches[0]
      if (d && t && scaleRef.current === 1 && t.clientY - d.y > 120 && Math.abs(t.clientX - d.x) < 60) onSwipeDown()
      if (e.touches.length === 0) g.current.down = null
    }
    el.addEventListener('touchstart', onStart, { passive: false })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSwipeDown])
  return (
    <div
      ref={box}
      onDoubleClick={(e) => zoomTo(scaleRef.current > 1 ? 1 : 2.5, e.clientX, e.clientY)}
      className={`h-full w-full shrink-0 snap-center ${scale > 1 ? 'overflow-auto' : 'overflow-hidden'}`}
      style={{ touchAction: scale > 1 ? 'pan-x pan-y' : 'pan-x' }}
    >
      <div className="flex items-center justify-center" style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }}>
        <img src={src} alt="" draggable={false} className="max-h-full max-w-full select-none object-contain" style={{ width: scale > 1 ? '100%' : undefined, height: scale > 1 ? '100%' : undefined }} />
      </div>
    </div>
  )
}

function Viewer({ images, index: start, title, action, onClose }) {
  const track = useRef(null)
  const [index, setIndex] = useState(start)
  const [zoomed, setZoomed] = useState(false)

  useEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = start * el.clientWidth
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [start])

  const go = useCallback(
    (i) => {
      const el = track.current
      if (!el) return
      const n = Math.max(0, Math.min(images.length - 1, i))
      el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' })
    },
    [images.length],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index, onClose])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="flex h-14 shrink-0 items-center gap-3 px-3">
        <button onClick={onClose} className="rounded-full p-2" aria-label="Close">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>
        </button>
        <p className="min-w-0 flex-1 truncate text-sm">{title}</p>
        {images.length > 1 && <span className="text-xs text-white/70">{index + 1} / {images.length}</span>}
        {action && (
          <button onClick={action.onClick} className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium">
            {action.label}
          </button>
        )}
      </div>
      <div
        ref={track}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className={`no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory ${zoomed ? 'overflow-x-hidden' : 'overflow-x-auto'}`}
      >
        {images.map((im, i) => (
          <Slide key={(im.url || im.thumb) + i} im={im} active={i === index} onZoomChange={i === index ? setZoomed : undefined} onSwipeDown={onClose} />
        ))}
      </div>
      {images.length > 1 && (
        <>
          <button onClick={() => go(index - 1)} disabled={index === 0} className="absolute top-1/2 left-2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl disabled:opacity-0 md:flex" aria-label="Previous photo">‹</button>
          <button onClick={() => go(index + 1)} disabled={index === images.length - 1} className="absolute top-1/2 right-2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl disabled:opacity-0 md:flex" aria-label="Next photo">›</button>
          <div className="no-scrollbar flex shrink-0 justify-center gap-1.5 overflow-x-auto px-3 py-3">
            {images.map((im, i) => (
              <button key={i} onClick={() => go(i)} className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 ${i === index ? 'border-white' : 'border-transparent opacity-50'}`} aria-label={`Photo ${i + 1}`}>
                <img src={im.thumb || im.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </>
      )}
      {images.length === 1 && <p className="pb-4 text-center text-[0.7rem] text-white/50">Pinch or double-tap to zoom · swipe down to close</p>}
    </div>
  )
}
