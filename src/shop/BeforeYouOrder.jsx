import { Link } from 'react-router-dom'
import { KEY_POINTS } from './policies.js'

// Short policy summary shown right next to the order button.
export default function BeforeYouOrder({ className = '' }) {
  return (
    <div className={`border border-gold/50 bg-gold-100/50 p-4 ${className}`}>
      <p className="mb-2.5 text-[0.65rem] font-medium uppercase tracking-[0.3em] text-gold">Before you order</p>
      <ul className="space-y-1.5">
        {KEY_POINTS.map((pt) => (
          <li key={pt} className="flex gap-2.5 text-[0.82rem] leading-snug text-ink/85">
            <span className="mt-[0.45rem] h-1 w-1 shrink-0 rotate-45 bg-gold" />
            {pt}
          </li>
        ))}
      </ul>
      <Link to="/policies" className="mt-3 inline-block text-[0.68rem] font-medium uppercase tracking-[0.18em] text-wine underline decoration-gold/50 underline-offset-4">
        Full shipping & returns policy
      </Link>
    </div>
  )
}
