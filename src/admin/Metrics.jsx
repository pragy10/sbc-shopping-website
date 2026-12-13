import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { TopBar } from './AdminApp.jsx'
import { Spinner } from './ui.jsx'
import AiUsage, { useAiUsage } from './AiUsage.jsx'
import StorageMeter from './Storage.jsx'

// One place for the numbers: free AI left today, storage used, and how the catalog looks.
export default function Metrics() {
  const [usage] = useAiUsage()
  const [data, setData] = useState(null)
  useEffect(() => {
    const get = (url, key) => api(url).then((d) => d[key]).catch(() => [])
    Promise.all([
      get('/api/admin/products', 'products'),
      get('/api/admin/drafts', 'drafts'),
      get('/api/admin/reviews', 'reviews'),
      get('/api/admin/categories', 'categories'),
      get('/api/admin/codes', 'codes'),
    ]).then(([products, drafts, reviews, categories, codes]) => setData({ products, drafts, reviews, categories, codes }))
  }, [])

  const m = useMemo(() => {
    if (!data) return null
    const { products, reviews, categories, codes } = data
    const now = Date.now() / 1000
    const by = (key) => products.reduce((acc, p) => ((acc[p[key] || 'none'] = (acc[p[key] || 'none'] || 0) + 1), acc), {})
    const status = by('status')
    const perCat = by('category_id')
    const perCode = by('code_group_id')
    const rated = reviews.filter((r) => r.rating)
    return {
      total: products.length,
      status,
      week: products.filter((p) => now - (p.created_at || 0) < 7 * 86400).length,
      month: products.filter((p) => now - (p.created_at || 0) < 30 * 86400).length,
      noCat: perCat.none || 0,
      noCode: perCode.none || 0,
      noPhoto: products.filter((p) => !p.images?.length).length,
      cats: [...categories.map((c) => [c.name, perCat[c.id] || 0, `/?cat=${c.id}`]), ['No category', perCat.none || 0]]
        .filter(([, n]) => n)
        .sort((a, b) => b[1] - a[1]),
      codes: [...codes.map((c) => [c.code, perCode[c.id] || 0, `/?code=${c.id}`]), ['No code', perCode.none || 0, '/?code=none']]
        .filter(([, n]) => n)
        .sort((a, b) => b[1] - a[1]),
      reviews: reviews.length,
      shownReviews: reviews.filter((r) => Number(r.visible)).length,
      avg: rated.length ? rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length : 0,
    }
  }, [data])

  return (
    <>
      <TopBar title="Metrics" />
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {!m ? (
          <div className="flex justify-center py-20 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="In the shop" value={m.status.active || 0} sub={`of ${m.total} products`} />
              <Stat label="Waiting for review" value={data.drafts.length} sub="coded photos" to={data.drafts.length ? '/review' : null} />
              <Stat label="Sold out" value={m.status.soldout || 0} />
              <Stat label="Hidden" value={m.status.hidden || 0} />
              <Stat label="Added this week" value={m.week} sub={`${m.month} in 30 days`} />
              <Stat
                label="Reviews"
                value={m.reviews}
                sub={m.reviews ? `★ ${m.avg.toFixed(1)} · ${m.shownReviews} shown` : 'none yet'}
                to="/reviews"
              />
            </div>

            <AiUsage usage={usage} />
            <StorageMeter />

            {(m.noCat > 0 || m.noCode > 0 || m.noPhoto > 0) && (
              <Section title="Needs a look">
                <div className="divide-y divide-line rounded-2xl bg-white shadow-sm">
                  {m.noCat > 0 && <Todo to="/?cat=none" n={m.noCat} text="without a category" />}
                  {m.noCode > 0 && <Todo to="/?code=none" n={m.noCode} text="without a code" />}
                  {m.noPhoto > 0 && <Todo n={m.noPhoto} text="without a photo" />}
                </div>
              </Section>
            )}

            {m.cats.length > 0 && (
              <Section title="Products per category">
                <Bars rows={m.cats} />
              </Section>
            )}
            {m.codes.length > 0 && (
              <Section title="Products per code">
                <Bars rows={m.codes} />
              </Section>
            )}
          </>
        )}
      </div>
    </>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-medium uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  )
}

function Stat({ label, value, sub, to }) {
  const body = (
    <>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-serif text-3xl font-semibold text-wine-900">{Number(value).toLocaleString('en-IN')}</p>
      {sub && <p className="mt-0.5 text-[0.7rem] text-muted">{sub}</p>}
    </>
  )
  const cls = 'block rounded-2xl bg-white p-4 shadow-sm'
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

function Todo({ n, text, to }) {
  const body = (
    <>
      <span className="text-sm"><b className="font-semibold">{n}</b> product{n === 1 ? '' : 's'} {text}</span>
      {to && <span className="text-sm text-gold">Show →</span>}
    </>
  )
  const cls = 'flex items-center justify-between px-4 py-3'
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

function Bars({ rows }) {
  const max = Math.max(...rows.map(([, n]) => n))
  return (
    <div className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
      {rows.map(([label, n, to]) => {
        const row = (
          <>
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium text-ink">{label}</span>
              <span className="text-muted">{n}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blush-100">
              <div className="h-full rounded-full bg-wine/70" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </>
        )
        return to ? <Link key={label} to={to} className="block">{row}</Link> : <div key={label}>{row}</div>
      })}
    </div>
  )
}
