import { Link } from 'react-router-dom'
import { TopBar } from './AdminApp.jsx'

// Everything that isn't used every day lives here, so the main tabs stay simple.
const ITEMS = [
  ['/review', 'Review drafts', 'Coded photos waiting to be checked', <path key="r" d="M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5" strokeLinejoin="round" />],
  ['/reviews', 'Customer reviews', 'Add and arrange reviews on the shop', <path key="s" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z" strokeLinejoin="round" />],
  ['/categories', 'Categories', 'Bangles, sets, earrings…', <path key="c" d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />],
  ['/settings', 'Settings', 'Password and sign out', <><circle key="a" cx="12" cy="12" r="3" /><path key="b" d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" strokeLinecap="round" /></>],
]

export default function More() {
  return (
    <>
      <TopBar title="More" />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <div className="divide-y divide-line overflow-hidden rounded-2xl bg-white shadow-sm">
          {ITEMS.map(([to, title, sub, icon]) => (
            <Link key={to} to={to} className="flex items-center gap-4 px-4 py-4">
              <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-wine" fill="none" stroke="currentColor" strokeWidth="1.7">{icon}</svg>
              <span className="min-w-0 flex-1">
                <span className="block text-base text-ink">{title}</span>
                <span className="block truncate text-xs text-muted">{sub}</span>
              </span>
              <span className="text-muted">›</span>
            </Link>
          ))}
          <a href="/" target="_blank" rel="noopener" className="flex items-center gap-4 px-4 py-4">
            <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-wine" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="min-w-0 flex-1">
              <span className="block text-base text-ink">Open the shop</span>
              <span className="block truncate text-xs text-muted">See it the way customers do</span>
            </span>
            <span className="text-muted">↗</span>
          </a>
        </div>
      </div>
    </>
  )
}
