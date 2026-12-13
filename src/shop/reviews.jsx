import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { useLightbox } from '../components/Lightbox.jsx'

export function useReviews() {
  const [state, setState] = useState({ loading: true, reviews: [], average: null, count: 0, error: null })
  useEffect(() => {
    api('/api/reviews')
      .then((d) => setState({ loading: false, error: null, ...d }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })))
  }, [])
  return state
}

export function Stars({ value, className = 'h-3.5 w-3.5' }) {
  return (
    <span className="inline-flex gap-0.5 text-gold" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={className} fill={i <= Math.round(value) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2">
          <path d="M10 1.8l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 14.2 5 17l1.2-5.6L2 7.6l5.6-.6z" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  )
}

export function ReviewCard({ r }) {
  const [open, setOpen] = useState(false)
  const viewer = useLightbox()
  return (
    <figure className="flex h-full flex-col border border-line bg-white p-5">
      <Stars value={r.rating} />
      <blockquote className={`mt-3 flex-1 font-serif text-lg leading-snug text-ink ${open ? '' : 'line-clamp-6'}`}>
        “{r.text}”
      </blockquote>
      {r.text.length > 260 && (
        <button onClick={() => setOpen(!open)} className="mt-1 self-start text-xs text-gold">
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
      {r.photo && (
        <button onClick={() => viewer.open([{ url: r.photo, thumb: r.thumb }], 0, { title: `From ${r.name}` })} className="mt-4 block w-full cursor-zoom-in" aria-label="Expand photo">
          <img src={r.thumb || r.photo} alt={`Photo from ${r.name}`} loading="lazy" className="max-h-56 w-full bg-blush-100 object-cover" />
        </button>
      )}
      <figcaption className="mt-4 text-[0.72rem] uppercase tracking-[0.2em] text-muted">
        {r.name}
        {r.place && <span className="text-muted/70"> · {r.place}</span>}
      </figcaption>
    </figure>
  )
}
