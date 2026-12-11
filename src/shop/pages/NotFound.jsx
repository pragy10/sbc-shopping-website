import { Link } from 'react-router-dom'
import { usePageTitle } from '../common.jsx'

export default function NotFound() {
  usePageTitle('Not found')
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="font-serif text-6xl text-gold">404</p>
      <h1 className="mt-4 text-3xl">We couldn't find that page</h1>
      <p className="mt-3 text-sm text-muted">The piece may have been removed. Have a look at the rest of the collection.</p>
      <Link to="/shop" className="btn btn-solid mt-8">Go to the shop</Link>
    </div>
  )
}
