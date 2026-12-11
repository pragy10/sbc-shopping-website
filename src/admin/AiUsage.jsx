import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'

// Shows how much of Cloudflare's free daily AI allowance (10,000 neurons) is used.
export function useAiUsage(deps = []) {
  const [usage, setUsage] = useState(null)
  const load = () => api('/api/admin/ai-usage').then(setUsage).catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, deps)
  return [usage, load]
}

const fmt = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 1 })

export default function AiUsage({ usage, compact = false }) {
  if (!usage) return null
  const pct = Math.min(100, (usage.neurons / usage.limit) * 100)
  const resets = new Date(usage.resets_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  const low = usage.photos_left < 50
  return (
    <div className={`rounded-2xl bg-white ${compact ? 'p-3' : 'p-4'} shadow-sm`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-ink">Free AI today</p>
        <p className="text-xs text-muted">
          {fmt(usage.neurons)} / {fmt(usage.limit)} neurons
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-blush-100">
        <div className={`h-full rounded-full ${low ? 'bg-red-500' : 'bg-gold'}`} style={{ width: `${Math.max(pct, usage.neurons ? 1 : 0)}%` }} />
      </div>
      <p className={`mt-1.5 text-xs ${low ? 'text-red-600' : 'text-muted'}`}>
        About {usage.photos_left.toLocaleString('en-IN')} photos left · {usage.calls} read today · resets {resets}
      </p>
      {!compact && (
        <p className="mt-1 text-[0.7rem] text-muted/80">
          About {fmt(usage.per_photo)} neurons per photo. If the limit runs out, photos still upload and you type the price by hand.
        </p>
      )}
    </div>
  )
}
