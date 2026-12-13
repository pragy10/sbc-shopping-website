import { useEffect, useState } from 'react'
import { Routes, Route, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { api } from '../lib/api.js'
import { ToastProvider, Spinner } from './ui.jsx'
import Login from './Login.jsx'
import Products from './Products.jsx'
import ProductForm from './ProductForm.jsx'
import Categories from './Categories.jsx'
import Codes from './Codes.jsx'
import AddChoice from './AddChoice.jsx'
import Batch from './Batch.jsx'
import Review from './Review.jsx'
import Settings from './Settings.jsx'
import Reviews from './Reviews.jsx'
import Metrics from './Metrics.jsx'
import More from './More.jsx'
import { Monogram } from '../components/Logo.jsx'

function TabBar() {
  const { pathname } = useLocation()
  // The product form has its own Publish bar at the bottom.
  if (['/new', '/edit', '/add', '/batch', '/settings'].some((p) => pathname.startsWith(p))) return null
  const tab = ({ isActive }) =>
    `flex flex-1 flex-col items-center gap-1 py-2 text-[0.7rem] font-medium ${isActive ? 'text-wine' : 'text-muted'}`
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-end px-2 pt-1">
        <NavLink to="/" end className={tab}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
          </svg>
          Products
        </NavLink>
        <NavLink to="/codes" className={tab}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8-9 9-8-8z" strokeLinejoin="round" /><circle cx="8.5" cy="8.5" r="1.5" />
          </svg>
          Codes
        </NavLink>
        <NavLink to="/add" className="-mt-6 flex flex-1 flex-col items-center gap-1 text-[0.7rem] font-medium text-wine">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-wine text-white shadow-lg shadow-wine/30">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </span>
          Add
        </NavLink>
        <NavLink to="/metrics" className={tab}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          </svg>
          Metrics
        </NavLink>
        <NavLink to="/more" className={() => tab({ isActive: ['/more', '/review', '/categories'].some((p) => pathname.startsWith(p)) })}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
            <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
          </svg>
          More
        </NavLink>
      </div>
    </nav>
  )
}

export function TopBar({ title, right, back }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-lg items-center gap-3 px-4">
        {back ? (
          <button onClick={() => navigate(-1)} className="-ml-2 rounded-full p-2 text-wine" aria-label="Back">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <Monogram className="h-8 w-8" />
        )}
        <h1 className="flex-1 truncate font-serif text-xl font-semibold">{title}</h1>
        {right ?? (!back && (
          <a href="/" target="_blank" rel="noopener" className="rounded-full px-3 py-2 text-sm font-medium text-wine">
            Shop ↗
          </a>
        ))}
      </div>
    </header>
  )
}

export default function AdminApp() {
  const [authed, setAuthed] = useState(null)
  useEffect(() => {
    api('/api/admin/me').then(() => setAuthed(true)).catch(() => setAuthed(false))
  }, [])

  return (
    <ToastProvider>
      {authed === null ? (
        <div className="flex min-h-dvh items-center justify-center text-wine"><Spinner className="h-8 w-8" /></div>
      ) : !authed ? (
        <Login onDone={() => setAuthed(true)} />
      ) : (
        <div className="min-h-dvh pb-28">
          <Routes>
            <Route index element={<Products onLogout={() => setAuthed(false)} />} />
            <Route path="add" element={<AddChoice />} />
            <Route path="batch" element={<Batch />} />
            <Route path="review" element={<Review />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="settings" element={<Settings onLogout={() => setAuthed(false)} />} />
            <Route path="new" element={<ProductForm />} />
            <Route path="edit/:id" element={<ProductForm />} />
            <Route path="categories" element={<Categories />} />
            <Route path="codes" element={<Codes />} />
            <Route path="metrics" element={<Metrics />} />
            <Route path="more" element={<More />} />
            <Route path="*" element={<Products onLogout={() => setAuthed(false)} />} />
          </Routes>
          <TabBar />
        </div>
      )}
    </ToastProvider>
  )
}
