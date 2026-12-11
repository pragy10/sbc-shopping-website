import { useEffect } from 'react'

export function SectionTitle({ eyebrow, title, children }) {
  return (
    <div className="mb-8 text-center">
      {eyebrow && <p className="mb-2 text-[0.68rem] font-medium uppercase tracking-[0.35em] text-gold">{eyebrow}</p>}
      <h2 className="text-4xl sm:text-5xl">{title}</h2>
      <Ornament />
      {children && <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">{children}</p>}
    </div>
  )
}

// Small gold divider used under section titles.
export function Ornament({ className = 'mt-3' }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-gold ${className}`} aria-hidden="true">
      <span className="h-px w-10 bg-gold/50" />
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="currentColor"><path d="M6 0l1.4 4.6L12 6l-4.6 1.4L6 12 4.6 7.4 0 6l4.6-1.4z" /></svg>
      <span className="h-px w-10 bg-gold/50" />
    </div>
  )
}

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Sai Beads Corner` : 'Sai Beads Corner · Handpicked jewellery, made to order'
  }, [title])
}

export const STEPS = [
  { n: '1', title: 'Browse & pick', text: 'Find a piece you love and open it to see the price, photos and details.' },
  { n: '2', title: 'Order on WhatsApp', text: 'Tap "Order on WhatsApp". Your message with the product is ready to send.' },
  { n: '3', title: 'Made for you', text: 'We confirm the details with you, then the piece is made and delivered to you.' },
]

export function Steps({ compact = false }) {
  return (
    <ol className={`grid gap-4 ${compact ? '' : 'sm:grid-cols-3 sm:gap-6'}`}>
      {STEPS.map((s) => (
        <li key={s.n} className={`flex gap-4 border border-line bg-white/80 p-5 ${compact ? '' : 'sm:flex-col sm:p-7'}`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/60 font-serif text-xl italic text-gold">
            {s.n}
          </span>
          <div>
            <p className="font-serif text-xl font-semibold text-wine-900">{s.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function LoadError({ message, onRetry }) {
  return (
    <div className="mx-auto max-w-sm py-20 text-center">
      <p className="font-serif text-2xl text-wine-900">Couldn't load the collection</p>
      <p className="mt-2 text-sm text-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-solid mt-6">
          Try again
        </button>
      )}
    </div>
  )
}
