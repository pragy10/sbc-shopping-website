import { Link } from 'react-router-dom'
import { usePageTitle, Ornament } from '../common.jsx'
import { POLICIES } from '../policies.js'
import { useCatalog } from '../catalog.jsx'
import { waLink, generalMessage } from '../../lib/whatsapp.js'
import WhatsAppIcon from '../../components/WhatsAppIcon.jsx'

export default function Policies() {
  usePageTitle('Shipping & returns')
  const { whatsapp } = useCatalog()
  return (
    <div className="animate-fade mx-auto max-w-3xl px-5 pt-10 sm:px-6 sm:pt-14">
      <div className="text-center">
        <p className="mb-2 text-[0.68rem] font-medium uppercase tracking-[0.35em] text-gold">Please read before ordering</p>
        <h1 className="text-5xl sm:text-6xl">Shipping & returns</h1>
        <Ornament />
      </div>

      <nav className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 sm:flex-wrap sm:justify-center">
        {POLICIES.map((s, i) => (
          <a key={s.title} href={`#p${i}`} className="shrink-0 border border-line bg-white px-3 py-1.5 text-[0.68rem] uppercase tracking-[0.15em] text-ink hover:border-wine">
            {s.title.replace(/ \(.*\)/, '')}
          </a>
        ))}
      </nav>

      <div className="mt-8 space-y-5">
        {POLICIES.map((s, i) => (
          <section
            id={`p${i}`}
            key={s.title}
            className={`scroll-mt-24 border bg-white p-6 sm:p-8 ${s.title.startsWith('Unboxing') ? 'border-gold/60 bg-gold-100/40' : 'border-line'}`}
          >
            <h2 className="text-2xl sm:text-3xl">{s.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {s.points.map((pt) => (
                <li key={pt} className="flex gap-3 text-[0.95rem] leading-relaxed text-ink/85">
                  <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rotate-45 bg-gold" />
                  {pt}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-center">
        <Link to="/shop" className="btn btn-solid">Browse the collection</Link>
        <a href={waLink(whatsapp, generalMessage)} target="_blank" rel="noopener" className="btn btn-outline">
          <WhatsAppIcon className="h-4 w-4" /> Ask a question
        </a>
      </div>
    </div>
  )
}
