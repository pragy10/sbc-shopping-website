import { usePageTitle, Ornament, LoadError } from '../common.jsx'
import { useReviews, Stars, ReviewCard } from '../reviews.jsx'
import { useCatalog } from '../catalog.jsx'
import { waLink } from '../../lib/whatsapp.js'

export default function Reviews() {
  usePageTitle('Customer reviews')
  const { whatsapp } = useCatalog()
  const { loading, error, reviews, average, count } = useReviews()
  return (
    <div className="animate-fade mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
      <div className="text-center">
        <p className="mb-2 text-[0.68rem] font-medium uppercase tracking-[0.35em] text-gold">Kind words</p>
        <h1 className="text-5xl sm:text-6xl">Customer reviews</h1>
        <Ornament />
        {count > 0 && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
            <Stars value={average} className="h-4 w-4" /> {average} from {count} review{count === 1 ? '' : 's'}
          </p>
        )}
      </div>

      {loading ? (
        <p className="py-20 text-center text-muted">Loading…</p>
      ) : error ? (
        <LoadError message={error} onRetry={() => window.location.reload()} />
      ) : reviews.length === 0 ? (
        <p className="py-20 text-center text-muted">Reviews are coming soon.</p>
      ) : (
        <div className="mt-10 columns-1 gap-5 sm:columns-2 lg:columns-3 [&>*]:mb-5 [&>*]:break-inside-avoid">
          {reviews.map((r) => (
            <ReviewCard key={r.id} r={r} />
          ))}
        </div>
      )}

      <div className="mt-12 text-center">
        <p className="text-sm text-muted">Bought from us? We'd love to hear from you.</p>
        <a
          href={waLink(whatsapp, "Hi Sai Beads Corner! I'd like to share a review:")}
          target="_blank"
          rel="noopener"
          className="btn btn-outline mt-4 inline-flex"
        >
          Send us your review
        </a>
      </div>
    </div>
  )
}
