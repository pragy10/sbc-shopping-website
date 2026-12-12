import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import WhatsAppIcon from '../components/WhatsAppIcon.jsx'
import { useCatalog } from './catalog.jsx'
import { waLink, generalMessage } from '../lib/whatsapp.js'

const navClass = ({ isActive }) =>
  `text-[0.72rem] uppercase tracking-[0.2em] transition-colors ${isActive ? 'text-gold' : 'text-ink hover:text-gold'}`

// Slim notice bar: the one rule shoppers must not miss, with a link to the rest.
function NoticeBar() {
  return (
    <Link
      to="/policies"
      className="block bg-wine-900 px-4 py-2 text-center text-[0.68rem] tracking-[0.08em] text-white/90 hover:text-white"
    >
      <span className="text-gold">✦</span> 360° unboxing video needed for any claim
      <span className="hidden sm:inline"> · Payment confirms booking</span> ·{' '}
      <span className="underline decoration-gold/60 underline-offset-2">Policies</span>
    </Link>
  )
}

function Header() {
  const [open, setOpen] = useState(false)
  const { categories } = useCatalog()
  const { pathname } = useLocation()
  useEffect(() => {
    setOpen(false)
  }, [pathname])
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="Sai Beads Corner home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          <NavLink to="/" end className={navClass}>Home</NavLink>
          <NavLink to="/shop" className={navClass}>Shop</NavLink>
          <NavLink to="/how-to-order" className={navClass}>How to order</NavLink>
          <NavLink to="/reviews" className={navClass}>Reviews</NavLink>
          <NavLink to="/policies" className={navClass}>Shipping & returns</NavLink>
        </nav>
        <button
          className="-mr-2 rounded-full p-2 text-wine md:hidden"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Rendered into <body>: the header's backdrop-blur would otherwise trap this
          fixed panel inside the header's 64px box. */}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 bg-wine-900/30" onClick={() => setOpen(false)} />
            <div className="animate-fade absolute inset-y-0 right-0 flex w-[82%] max-w-xs flex-col overflow-y-auto bg-paper p-6 shadow-xl">
              <div className="mb-8 flex items-center justify-between">
                <Logo compact />
                <button onClick={() => setOpen(false)} className="rounded-full p-2 text-wine" aria-label="Close menu">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <nav className="flex flex-col gap-5 font-serif text-2xl text-wine-900">
                <Link to="/">Home</Link>
                <Link to="/shop">Shop all</Link>
                <Link to="/how-to-order">How to order</Link>
                <Link to="/reviews">Customer reviews</Link>
                <Link to="/policies">Shipping & returns</Link>
              </nav>
              {categories.length > 0 && (
                <>
                  <p className="mt-10 mb-3 text-xs font-medium uppercase tracking-[0.25em] text-muted">Categories</p>
                  <div className="flex flex-col gap-3">
                    {categories.map((c) => (
                      <Link key={c.id} to={`/shop/${c.slug}`} className="text-ink">
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </header>
  )
}

function Footer() {
  const { categories, whatsapp } = useCatalog()
  return (
    <footer className="mt-24 bg-wine-900 text-white/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
            Handpicked jewellery, made to order just for you. Browse the collection and message us on WhatsApp to order.
          </p>
        </div>
        <div>
          <p className="mb-3 text-[0.68rem] font-medium uppercase tracking-[0.3em] text-gold">Shop</p>
          <ul className="space-y-2 text-sm">
            <li><Link to="/shop" className="hover:text-gold">All jewellery</Link></li>
            {categories.map((c) => (
              <li key={c.id}><Link to={`/shop/${c.slug}`} className="hover:text-gold">{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-[0.68rem] font-medium uppercase tracking-[0.3em] text-gold">Talk to us</p>
          <a
            href={waLink(whatsapp, generalMessage)}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 text-sm text-white/90 hover:text-gold"
          >
            <WhatsAppIcon className="h-4 w-4 text-[#25D366]" /> +91 {whatsapp.slice(2, 7)} {whatsapp.slice(7)}
          </a>
          <p className="mt-2 text-sm"><Link to="/how-to-order" className="hover:text-gold">How ordering works</Link></p>
          <p className="mt-2 text-sm"><Link to="/reviews" className="hover:text-gold">Customer reviews</Link></p>
          <p className="mt-2 text-sm"><Link to="/policies" className="hover:text-gold">Shipping & returns</Link></p>
          <p className="mt-4 text-xs text-white/50">WhatsApp only, please. No calls.</p>
        </div>
      </div>
      <p className="border-t border-white/10 py-5 text-center text-xs text-white/60">
        © {new Date().getFullYear()} Sai Beads Corner
      </p>
    </footer>
  )
}

function FloatingWhatsApp() {
  const { whatsapp } = useCatalog()
  const { pathname } = useLocation()
  // Product pages have their own order bar at the bottom.
  if (pathname.startsWith('/product/')) return null
  return (
    <a
      href={waLink(whatsapp, generalMessage)}
      target="_blank"
      rel="noopener"
      aria-label="Chat with us on WhatsApp"
      className="fixed right-4 bottom-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-wine-900/20 transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  )
}

export default function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <NoticeBar />
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
    </div>
  )
}
