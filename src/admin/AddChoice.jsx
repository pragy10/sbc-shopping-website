import { Link, useSearchParams } from 'react-router-dom'
import { TopBar } from './AdminApp.jsx'

// First step of adding products: coded supplier photos (AI reads the price) or a normal product.
export default function AddChoice() {
  const [params] = useSearchParams()
  const shared = params.get('shared')
  const q = shared ? `shared=${shared}` : ''
  const card = 'block rounded-2xl border border-line bg-white p-5 shadow-sm active:bg-blush-50'
  return (
    <>
      <TopBar back title="Add products" />
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-5">
        {shared && shared !== 'missed' && (
          <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm text-ink">{shared} shared photo{shared === '1' ? '' : 's'} ready. How should they be added?</p>
        )}
        <Link to={`/batch${q ? `?${q}` : ''}`} className={card}>
          <p className="font-serif text-xl font-semibold text-wine-900">Coded photos</p>
          <p className="mt-1 text-sm text-muted">
            Supplier photos with a code printed on them (PC, LC, DP, SSG, O, ANI). Pick many at once. The price is worked out for you, and you check each one before it goes live.
          </p>
          <p className="mt-3 text-sm font-medium text-gold">One photo = one product →</p>
        </Link>
        <Link to={`/new?code=RS${q ? `&${q}` : ''}`} className={card}>
          <p className="font-serif text-xl font-semibold text-wine-900">No code (RS)</p>
          <p className="mt-1 text-sm text-muted">Type the name and price yourself. Several photos can go on one product.</p>
          <p className="mt-3 text-sm font-medium text-gold">Add one product →</p>
        </Link>
      </div>
    </>
  )
}
