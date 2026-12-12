import { Link } from 'react-router-dom'
import { useCatalog } from '../catalog.jsx'
import { ProductGrid, ProductGridSkeleton } from '../ProductCard.jsx'
import { SectionTitle, Steps, usePageTitle, LoadError } from '../common.jsx'
import { useReviews, ReviewCard, Stars } from '../reviews.jsx'
import { Monogram } from '../../components/Logo.jsx'
import WhatsAppIcon from '../../components/WhatsAppIcon.jsx'
import { waLink, generalMessage } from '../../lib/whatsapp.js'

function Hero({ products }) {
  const pics = products.filter((p) => p.images[0]).slice(0, 2)
  return (
    <section className="bg-hero border-b border-line">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.1fr_1fr] md:py-24">
        <div className="text-center md:text-left">
          <p className="mb-5 flex items-center justify-center gap-3 text-[0.68rem] font-medium uppercase tracking-[0.35em] text-gold md:justify-start">
            <span className="h-px w-8 bg-gold/60" /> Made to order <span className="h-px w-8 bg-gold/60 md:hidden" />
          </p>
          <h1 className="text-[2.9rem] leading-[1.02] sm:text-[4.2rem]">
            Timeless jewellery,
            <br />
            <em className="text-gold">made for you</em>
          </h1>
          <p className="mx-auto mt-6 max-w-sm text-[0.95rem] leading-relaxed font-light text-ink/80 md:mx-0">
            Handpicked necklaces, earrings, bangles and sets. Choose your favourite and order in a single message on WhatsApp.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-5 md:justify-start">
            <Link to="/shop" className="btn btn-solid">Explore the collection</Link>
            <Link to="/how-to-order" className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-wine underline decoration-gold/50 underline-offset-[6px]">
              How it works
            </Link>
          </div>
        </div>
        {pics.length >= 2 ? (
          <div className="relative mx-auto grid w-full max-w-md grid-cols-2 gap-4">
            <div className="relative mt-12">
              <span className="absolute -inset-2 border border-gold/40" />
              <img src={pics[0].images[0].thumb} alt="" className="relative aspect-[3/4] w-full object-cover" />
            </div>
            <div className="relative">
              <span className="absolute -inset-2 border border-gold/40" />
              <img src={pics[1].images[0].thumb} alt="" className="relative aspect-[3/4] w-full object-cover" />
            </div>
          </div>
        ) : (
          <Monogram className="mx-auto hidden h-64 w-64 md:block" />
        )}
      </div>
    </section>
  )
}

function Categories({ categories, products }) {
  const tiles = categories
    .map((c) => ({ ...c, cover: products.find((p) => p.category_id === c.id && p.images[0])?.images[0].thumb }))
    .filter((c) => c.cover) // only categories that have at least one piece with a photo
  if (!tiles.length) return null
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
      <SectionTitle eyebrow="Shop by" title="Categories" />
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0">
        {tiles.map((c) => (
          <Link key={c.id} to={`/shop/${c.slug}`} className="group w-32 shrink-0 snap-start text-center sm:w-auto">
            <div className="mx-auto aspect-[3/4] w-full overflow-hidden rounded-t-full bg-blush-100">
              {c.cover ? (
                <img src={c.cover} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center font-serif text-4xl text-wine">{c.name[0]}</span>
              )}
            </div>
            <p className="mt-3 font-serif text-xl text-wine-900 group-hover:text-gold">{c.name}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

// One short row per category (Bangles, Sets…) that has pieces, each with a "View all" link.
function CategoryRows({ categories, products }) {
  const rows = categories
    .map((c) => ({ ...c, items: products.filter((p) => p.category_id === c.id).slice(0, 4) }))
    .filter((c) => c.items.length)
  return rows.map((c) => (
    <section key={c.id} className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
      <SectionTitle eyebrow="Collection" title={c.name} />
      <ProductGrid products={c.items} />
      <div className="mt-10 text-center">
        <Link to={`/shop/${c.slug}`} className="btn btn-outline">View all {c.name.toLowerCase()}</Link>
      </div>
    </section>
  ))
}

// A few recent reviews, with a link to the full Reviews page. Hidden until there are some.
function HomeReviews() {
  const { reviews, average, count } = useReviews()
  if (!reviews.length) return null
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
      <SectionTitle eyebrow="Kind words" title="Loved by our customers">
        <span className="inline-flex items-center gap-2">
          <Stars value={average} /> {average} from {count} review{count === 1 ? '' : 's'}
        </span>
      </SectionTitle>
      <div className="grid gap-5 sm:grid-cols-3">
        {reviews.slice(0, 3).map((r) => (
          <ReviewCard key={r.id} r={{ ...r, photo: null }} />
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link to="/reviews" className="btn btn-outline inline-flex">Read all reviews</Link>
      </div>
    </section>
  )
}

export default function Home() {
  usePageTitle()
  const { loading, error, products, categories, codes, whatsapp, reload } = useCatalog()
  const newest = [...products].sort((a, b) => b.created_at - a.created_at).slice(0, 8)

  return (
    <div className="animate-fade">
      <Hero products={products} />
      <Categories categories={categories} products={products} />

      {codes.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 text-center sm:px-6">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.3em] text-gold">Shop by code</p>
          <div className="flex flex-wrap justify-center gap-2">
            {codes.map((c) => (
              <Link
                key={c.id}
                to={`/shop?code=${c.code}`}
                className="rounded-full border border-gold/30 bg-white px-5 py-2.5 text-sm hover:border-gold"
              >
                <span className="font-semibold text-gold">{c.code}</span>
                <span className="ml-2 text-xs text-muted">{c.shipping_charge === 0 ? 'Free shipping' : `+ ₹${c.shipping_charge} shipping`}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <SectionTitle eyebrow="Just in" title="New arrivals" />
        {loading ? (
          <ProductGridSkeleton count={4} />
        ) : error ? (
          <LoadError message={error} onRetry={reload} />
        ) : newest.length ? (
          <>
            <ProductGrid products={newest} />
            <div className="mt-10 text-center">
              <Link to="/shop" className="btn btn-outline">
                View all jewellery
              </Link>
            </div>
          </>
        ) : (
          <p className="text-center text-muted">New pieces are coming soon.</p>
        )}
      </section>

      {!loading && !error && <CategoryRows categories={categories} products={products} />}

      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <div className="border-y border-line bg-blush-50 px-5 py-14 sm:px-10">
          <SectionTitle eyebrow="Simple & personal" title="How ordering works">
            Every piece is made to order, so you get it fresh, just for you.
          </SectionTitle>
          <Steps />
        </div>
      </section>

      <HomeReviews />

      <section className="mx-auto max-w-6xl px-4 pt-20 text-center sm:px-6">
        <h2 className="text-3xl">Looking for something special?</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          Send us a photo or an idea, and we'll help you find it.
        </p>
        <a
          href={waLink(whatsapp, generalMessage)}
          target="_blank"
          rel="noopener"
          className="btn btn-solid mt-6 inline-flex items-center gap-2"
        >
          <WhatsAppIcon className="h-5 w-5" /> Message us on WhatsApp
        </a>
      </section>
    </div>
  )
}
