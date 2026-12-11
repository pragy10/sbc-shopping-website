import { Link } from 'react-router-dom'
import { Steps, usePageTitle } from '../common.jsx'
import { useCatalog } from '../catalog.jsx'
import { waLink, generalMessage } from '../../lib/whatsapp.js'
import WhatsAppIcon from '../../components/WhatsAppIcon.jsx'

const FAQ = [
  ['Why made to order?', 'We order each piece for you after you confirm, so you always get a fresh piece and we keep prices fair.'],
  ['How do I pay?', 'We share payment details on WhatsApp. Your order is booked once you send the payment screenshot.'],
  ['How long does delivery take?', 'Dispatch within 3 working days, then 5–7 working days for delivery (7–10 days for India Post and North India).'],
  ['What if something arrives damaged?', 'Record a continuous 360° unboxing video and send it to us within 24 hours. See Shipping & returns for the full rules.'],
  ['Can I ask for a different colour or a custom piece?', 'Yes! Send us a message with what you have in mind and we will check for you.'],
]

export default function HowToOrder() {
  usePageTitle('How to order')
  const { whatsapp } = useCatalog()
  return (
    <div className="animate-fade mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-14">
      <div className="text-center">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.3em] text-gold">About us</p>
        <h1 className="text-4xl sm:text-5xl">Made just for you</h1>
        <p className="mx-auto mt-5 max-w-xl leading-relaxed text-muted">
          Sai Beads Corner brings you handpicked jewellery: necklaces, earrings, bangles and sets for every occasion.
          There's no cart and no checkout. You pick what you love, message us, and we have it made for you.
        </p>
      </div>

      <div className="mt-12">
        <Steps />
      </div>

      <div className="mt-14">
        <h2 className="mb-4 text-center text-3xl">Questions</h2>
        <div className="border-t border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-line py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-lg text-wine-900">
                {q}
                <span className="text-xl text-gold transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>

      <p className="mt-8 text-center text-sm">
        <Link to="/policies" className="text-wine underline decoration-gold/50 underline-offset-4">Read the full shipping & returns policy</Link>
      </p>

      <div className="mt-14 flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-center">
        <Link to="/shop" className="btn btn-solid">Browse the collection</Link>
        <a href={waLink(whatsapp, generalMessage)} target="_blank" rel="noopener" className="btn btn-outline inline-flex items-center gap-2">
          <WhatsAppIcon className="h-5 w-5" /> Ask us anything
        </a>
      </div>
    </div>
  )
}
