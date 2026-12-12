import { Link } from 'react-router-dom'
import { rupees } from '../lib/format.js'

export default function ProductCard({ product }) {
  const [first, second] = product.images
  const soldOut = product.status === 'soldout'
  return (
    <Link to={`/product/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-blush-100">
        {first && (
          <img
            src={first.thumb}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-opacity duration-500"
          />
        )}
        {second && (
          <img
            src={second.thumb}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}
        {product.group?.code && (
          <span className="absolute top-3 right-3 bg-paper/90 px-2 py-0.5 text-[0.62rem] font-medium tracking-[0.15em] text-gold">
            {product.group.code}
          </span>
        )}
        {soldOut && (
          <span className="absolute top-3 left-3 bg-paper/90 px-2.5 py-1 text-[0.62rem] font-medium uppercase tracking-[0.15em] text-ink">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-3 px-0.5 text-center">
        <p className="line-clamp-2 font-serif text-[1.15rem] leading-snug text-wine-900 group-hover:text-gold">{product.name}</p>
        <p className="mt-1 flex items-baseline justify-center gap-2">
          <span className="text-sm font-medium tracking-wide text-ink">{rupees(product.price)}</span>
          {product.was_price && <span className="text-xs text-muted line-through">{rupees(product.was_price)}</span>}
          {product.discount_label && <span className="text-[0.65rem] font-medium uppercase tracking-wide text-gold">{product.discount_label}</span>}
        </p>
      </div>
    </Link>
  )
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-sm bg-blush-100" />
          <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-blush-100" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-blush-100" />
        </div>
      ))}
    </div>
  )
}

export function ProductGrid({ products }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}
