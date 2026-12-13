import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCatalog } from '../catalog.jsx'
import { ProductGrid, ProductGridSkeleton } from '../ProductCard.jsx'
import { usePageTitle, LoadError } from '../common.jsx'
import { rupees } from '../../lib/format.js'

const PRICES = [
  { id: 'any', label: 'Any price', test: () => true },
  { id: 'u500', label: 'Under ₹500', test: (p) => p < 500 },
  { id: '500', label: '₹500 – ₹1,000', test: (p) => p >= 500 && p <= 1000 },
  { id: '1000', label: '₹1,000 – ₹2,500', test: (p) => p > 1000 && p <= 2500 },
  { id: '2500', label: 'Above ₹2,500', test: (p) => p > 2500 },
]
const SORTS = {
  featured: { label: 'Featured', fn: (a, b) => a.sort_order - b.sort_order },
  new: { label: 'Newest', fn: (a, b) => b.created_at - a.created_at },
  low: { label: 'Price: low to high', fn: (a, b) => a.price - b.price },
  high: { label: 'Price: high to low', fn: (a, b) => b.price - a.price },
}

// Products are shown a page at a time; "Load more" adds the next page.
const PAGE = 24

const chip = (active) =>
  `shrink-0 border px-4 py-2 text-[0.7rem] uppercase tracking-[0.15em] transition-colors ${
    active ? 'border-wine bg-wine text-white' : 'border-line bg-white text-ink hover:border-wine'
  }`

const codeChip = (active) =>
  `shrink-0 px-3.5 py-1.5 text-xs font-medium tracking-[0.12em] transition-colors ${
    active ? 'bg-gold text-white' : 'bg-gold-100 text-gold hover:bg-gold hover:text-white'
  }`

export default function Shop() {
  const { category } = useParams()
  const { loading, error, products, categories, codes, reload } = useCatalog()
  const [params, setParams] = useSearchParams()
  const codeParam = (params.get('code') || '').toUpperCase()
  const activeCode = codes.find((c) => c.code === codeParam)
  const setCode = (code) => setParams(code ? { code } : {}, { replace: true })
  const withCode = (path) => (activeCode ? `${path}?code=${activeCode.code}` : path)
  const [price, setPrice] = useState('any')
  const [sort, setSort] = useState('featured')
  const current = categories.find((c) => c.slug === category)
  usePageTitle(current ? current.name : 'Shop')

  const list = useMemo(() => {
    const test = PRICES.find((p) => p.id === price).test
    return products
      .filter(
        (p) =>
          (!category || p.category_slug === category) &&
          (!activeCode || p.group?.code === activeCode.code) &&
          test(p.price),
      )
      .sort(SORTS[sort].fn)
      // Sold-out pieces go last so available ones are seen first.
      .sort((a, b) => (a.status === 'soldout') - (b.status === 'soldout'))
  }, [products, category, price, sort, activeCode])
  const [limit, setLimit] = useState(PAGE)
  // A new filter or sort starts again from the first page.
  useEffect(() => setLimit(PAGE), [category, price, sort, activeCode])

  return (
    <div className="animate-fade mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <div className="mb-6 text-center">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.3em] text-gold">The collection</p>
        <h1 className="text-5xl sm:text-6xl">{current ? current.name : category ? 'Not found' : 'All jewellery'}</h1>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:justify-center">
        <Link to={withCode('/shop')} className={chip(!category)}>All</Link>
        {categories.map((c) => (
          <Link key={c.id} to={withCode(`/shop/${c.slug}`)} className={chip(c.slug === category)}>
            {c.name}
          </Link>
        ))}
      </div>

      {codes.length > 0 && (
        <div className="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:justify-center">
          <span className="shrink-0 text-xs font-medium uppercase tracking-[0.2em] text-muted">Code</span>
          <button onClick={() => setCode('')} className={codeChip(!activeCode)}>Any</button>
          {codes.map((c) => (
            <button key={c.id} onClick={() => setCode(c.code)} className={codeChip(activeCode?.id === c.id)}>
              {c.code}
            </button>
          ))}
        </div>
      )}

      {activeCode && (
        <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 rounded-sm bg-gold-100 px-4 py-3 text-center text-sm text-wine-900">
          <span className="font-semibold text-gold">{activeCode.name || `${activeCode.code} code`}</span>
          <span>·</span>
          <span>{activeCode.shipping_charge === 0 ? 'Free shipping' : `Shipping ${rupees(activeCode.shipping_charge)}`}</span>
        </div>
      )}

      <div className="mt-5 mb-6 flex items-center justify-between gap-3 border-b border-line pb-4">
        <p className="text-sm text-muted">{loading ? 'Loading…' : `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}`}</p>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="price">Price</label>
          <select
            id="price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="border border-line bg-white py-2 pr-8 pl-3 text-sm"
          >
            {PRICES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <label className="sr-only" htmlFor="sort">Sort</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="border border-line bg-white py-2 pr-8 pl-3 text-sm"
          >
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <ProductGridSkeleton />
      ) : error ? (
        <LoadError message={error} onRetry={reload} />
      ) : list.length ? (
        <>
          <ProductGrid products={list.slice(0, limit)} />
          {list.length > limit && (
            <div className="mt-10 text-center">
              <p className="mb-3 text-xs text-muted">Showing {limit} of {list.length}</p>
              <button onClick={() => setLimit((n) => n + PAGE)} className="btn btn-outline">Load more</button>
            </div>
          )}
        </>
      ) : (
        <div className="py-16 text-center">
          <p className="font-serif text-2xl text-wine-900">Nothing here yet</p>
          <p className="mt-2 text-sm text-muted">Try another category or price range.</p>
        </div>
      )}
    </div>
  )
}
