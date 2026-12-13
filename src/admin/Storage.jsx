import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'

// How full the free storage is: photos (Workers KV), videos (Backblaze B2) and the database (D1).
export function useStorage() {
  const [s, setS] = useState(null)
  useEffect(() => {
    api('/api/admin/storage').then(setS).catch(() => {})
  }, [])
  return s
}

const size = (b) =>
  b == null ? '?' : b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`

function Bar({ label, used, limit, note, off }) {
  const pct = limit && used != null ? Math.min(100, (used / limit) * 100) : 0
  const tone = pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-gold'
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-muted">{off ? 'not set up' : `${size(used)} of ${size(limit)} · ${pct < 1 && used ? '<1' : Math.round(pct)}%`}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blush-100">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${off ? 0 : Math.max(pct, used ? 1 : 0)}%` }} />
      </div>
      {note && <p className={`mt-0.5 text-[0.7rem] ${pct > 90 ? 'text-red-600' : 'text-muted'}`}>{note}</p>}
    </div>
  )
}

export default function StorageMeter({ compact = false }) {
  const s = useStorage()
  if (!s) return null
  const p = s.photos
  const resets = new Date(s.resets_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  const writesLeft = p.daily_limit && p.writes_today != null ? Math.max(0, p.daily_limit - p.writes_today) : null
  const body = (
    <div className="space-y-2.5">
      <Bar
        label={`Photos (${p.store})`}
        used={p.bytes}
        limit={p.limit}
        note={`${p.estimated ? 'About ' : ''}${p.photos_left.toLocaleString('en-IN')} more photos fit${
          writesLeft != null ? ` · ${Math.floor(writesLeft / 2).toLocaleString('en-IN')} more uploads today (resets ${resets})` : ''
        }`}
      />
      <Bar label="Videos (Backblaze B2)" used={s.videos.bytes} limit={s.videos.limit} off={!s.videos.ready} note={s.videos.ready ? `${s.videos.count} videos` : null} />
      {!compact && <Bar label="Database (products, reviews…)" used={s.database.bytes} limit={s.database.limit} />}
      {!compact && (
        <p className="text-[0.7rem] text-muted/80">
          Free limits: photos 1 GB and 1,000 saves a day (each photo is 2 saves: photo + thumbnail), videos 10 GB, database 500 MB.
          {p.estimated && ' Photos added before this meter existed are estimated from the average size.'}
        </p>
      )}
    </div>
  )
  return (
    <div className={`rounded-2xl bg-white shadow-sm ${compact ? 'p-3' : 'p-4'}`}>
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-sm font-medium text-ink">Storage</p>
        {compact && <Link to="/metrics" className="text-xs text-gold">Details</Link>}
      </div>
      {body}
    </div>
  )
}
