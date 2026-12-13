import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { rupees, shippingLabel, addPrices } from '../../lib/format.js'
import { waLink, productMessage } from '../../lib/whatsapp.js'
import { useCatalog } from '../catalog.jsx'
import { ProductGrid } from '../ProductCard.jsx'
import { Steps, usePageTitle } from '../common.jsx'
import WhatsAppIcon from '../../components/WhatsAppIcon.jsx'
import NotFound from './NotFound.jsx'
import BeforeYouOrder from '../BeforeYouOrder.jsx'
import { useLightbox } from '../../components/Lightbox.jsx'

function Gallery({ images, videos = [], name }) {
  const [index, setIndex] = useState(0)
  const viewer = useLightbox()
  const track = useRef(null)
  const slides = [
    ...images.map((im) => ({ kind: 'img', key: im.id ?? im.key, ...im })),
    ...videos.map((v) => ({ kind: 'video', key: v.key, ...v })),
  ]
  const go = (i) => {
    setIndex(i)
    const el = track.current
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    setIndex(i)
    // Pause any video that has scrolled out of view.
    el.querySelectorAll('video').forEach((v, k) => {
      if (images.length + k !== i && !v.paused) v.pause()
    })
  }
  if (!slides.length) return <div className="aspect-square rounded-sm bg-blush-100" />
  return (
    <div>
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex aspect-square snap-x snap-mandatory overflow-x-auto rounded-sm bg-white"
      >
        {slides.map((s, i) =>
          s.kind === 'img' ? (
            <img
              key={s.key}
              src={s.url}
              onClick={() => viewer.open(images, i, { title: name })}
              alt={i === 0 ? name : `${name}, photo ${i + 1}`}
              className="h-full w-full shrink-0 cursor-zoom-in snap-center object-contain"
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ) : (
            <video
              key={s.key}
              src={s.url}
              controls
              playsInline
              preload="metadata"
              poster={images[0]?.url}
              aria-label={`${name}, video`}
              className="h-full w-full shrink-0 snap-center bg-black object-contain"
            />
          ),
        )}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {slides.map((s, i) => (
            <button
              key={s.key}
              onClick={() => go(i)}
              aria-label={s.kind === 'img' ? `Show photo ${i + 1}` : 'Show video'}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${i === index ? 'border-gold' : 'border-transparent opacity-70'}`}
            >
              {s.kind === 'img' ? (
                <img src={s.thumb} alt="" className="h-full w-full object-cover" />
              ) : (
                <>
                  {images[0] && <img src={images[0].thumb} alt="" className="h-full w-full object-cover brightness-50" />}
                  <span className="absolute inset-0 flex items-center justify-center bg-wine-900/40 text-xl text-white">▶</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Detail({ title, children, open = false }) {
  if (!children) return null
  return (
    <details open={open} className="group border-b border-line py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between font-serif text-lg text-wine-900">
        {title}
        <span className="text-xl text-gold transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="mt-3 text-sm leading-relaxed whitespace-pre-line text-muted">{children}</div>
    </details>
  )
}

export default function Product() {
  const { slug } = useParams()
  const catalog = useCatalog()
  const cached = catalog.products.find((p) => p.slug === slug)
  const [state, setState] = useState({ loading: true, product: cached || null, notFound: false })

  useEffect(() => {
    let alive = true
    setState({ loading: true, product: catalog.products.find((p) => p.slug === slug) || null, notFound: false })
    api(`/api/products/${encodeURIComponent(slug)}`)
      .then((d) => alive && setState({ loading: false, product: d.product, notFound: false }))
      .catch((e) => alive && setState((s) => ({ ...s, loading: false, notFound: e.status === 404 })))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const p = state.product
  usePageTitle(p?.name)
  if (state.notFound) return <NotFound />
  if (!p) {
    return (
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 sm:px-6 md:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-sm bg-blush-100" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 animate-pulse rounded bg-blush-100" />
          <div className="h-6 w-1/4 animate-pulse rounded bg-blush-100" />
        </div>
      </div>
    )
  }

  const url = `${window.location.origin}/product/${p.slug}`
  const orderHref = waLink(catalog.whatsapp, productMessage(p, url))
  const askHref = waLink(
    catalog.whatsapp,
    `Hi Sai Beads Corner! "${p.name}" (${p.code}) is sold out. Can you make something similar?\n\n${url}`,
  )
  const soldOut = p.status === 'soldout'
  const related = catalog.products.filter((x) => x.category_id === p.category_id && x.id !== p.id).slice(0, 4)
  const share = () => {
    if (navigator.share) navigator.share({ title: p.name, url }).catch(() => {})
    else navigator.clipboard?.writeText(url)
  }

  const orderButton = (className = '') =>
    soldOut ? (
      <a href={askHref} target="_blank" rel="noopener" className={`btn btn-outline flex items-center justify-center gap-2 ${className}`}>
        <WhatsAppIcon className="h-5 w-5" /> Ask for something similar
      </a>
    ) : (
      <a href={orderHref} target="_blank" rel="noopener" className={`btn btn-solid flex items-center justify-center gap-2 ${className}`}>
        <WhatsAppIcon className="h-5 w-5" /> Order on WhatsApp
      </a>
    )

  return (
    <div className="animate-fade pb-28 md:pb-0">
      <nav className="mx-auto max-w-6xl px-4 pt-5 text-xs text-muted sm:px-6">
        <Link to="/shop" className="hover:text-gold">Shop</Link>
        {p.category_slug && (
          <>
            <span className="mx-2">/</span>
            <Link to={`/shop/${p.category_slug}`} className="hover:text-gold">{p.category_name}</Link>
          </>
        )}
      </nav>

      <div className="mx-auto mt-4 grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 md:gap-12">
        <Gallery images={p.images} videos={p.videos} name={p.name} />

        <div className="md:pt-4">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-3xl leading-tight sm:text-4xl">{p.name}</h1>
            <button onClick={share} aria-label="Share" className="mt-1 rounded-full border border-line p-2.5 text-wine hover:border-wine">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-2xl font-semibold text-wine">{rupees(p.price)}</span>
            {p.was_price && <span className="text-muted line-through">{rupees(p.was_price)}</span>}
            {p.discount_label && <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-medium text-gold">{p.discount_label}</span>}
          </p>
          {p.group ? (
            <p className="mt-2 text-sm text-ink">
              {shippingLabel(p.group)}
              {p.group.shipping_charge > 0 && (
                <span className="text-muted"> · Total {rupees(addPrices(p.price, p.group.shipping_charge))}</span>
              )}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">Shipping confirmed on WhatsApp</p>
          )}
          <p className="mt-1 flex items-center gap-2 text-xs tracking-wide text-muted">
            Item no. {p.code}
            {p.group?.code && (
              <Link to={`/shop?code=${p.group.code}`} className="rounded-full bg-gold-100 px-2 py-0.5 font-semibold text-gold">
                Code {p.group.code}
              </Link>
            )}
          </p>

          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            {soldOut ? (
              <span className="rounded-full bg-ink/5 px-3 py-1.5 text-ink">Sold out</span>
            ) : (
              <span className="rounded-full bg-blush-100 px-3 py-1.5 text-wine-900">
                ✦ Made to order{p.delivery_days ? ` · ships in ${p.delivery_days}` : ''}
              </span>
            )}
          </div>

          {orderButton('mt-6 hidden md:flex')}
          <p className="mt-3 hidden text-center text-xs text-muted md:block">
            Opens WhatsApp with this piece's details already typed in.
          </p>

          {!soldOut && <BeforeYouOrder className="mt-6" />}

          <div className="mt-6 border-t border-line">
            <Detail title="Description" open>{p.description}</Detail>
            <Detail title="Material">{p.material}</Detail>
            <Detail title="Care instructions">{p.care}</Detail>
            <Detail title="How to order">
              <Steps compact />
            </Detail>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
          <h2 className="mb-8 text-center text-3xl">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}

      {/* Order bar fixed to the bottom on phones */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 pt-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold text-wine">{rupees(p.price)}</p>
            <p className="truncate text-[0.7rem] text-muted">{p.group ? shippingLabel(p.group) : p.code}</p>
          </div>
          {orderButton('flex-1 py-3.5')}
        </div>
      </div>
    </div>
  )
}
