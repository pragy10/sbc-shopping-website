import { useRef } from 'react'
import { Spinner } from './ui.jsx'
import { MAX_VIDEO_MB } from './videos.js'

export const MAX_VIDEOS = 3

// A row of product videos with add / remove / retry. Used on the product form and on draft cards.
export default function VideoPicker({ videos, ready, onAdd, onRemove, onRetry, compact = false }) {
  const input = useRef(null)
  if (ready === null) return null
  if (!ready) {
    if (compact) return null
    return (
      <section>
        <p className="mb-1 text-sm font-medium">Videos</p>
        <p className="rounded-xl bg-blush-50 px-3 py-2.5 text-xs text-muted">Video upload turns on once Backblaze B2 storage is connected (see DEPLOY.md).</p>
      </section>
    )
  }
  return (
    <section>
      {!compact && (
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-sm font-medium">Videos <span className="font-normal text-muted">(optional)</span></p>
          <p className="text-xs text-muted">Up to {MAX_VIDEO_MB} MB each · {videos.length}/{MAX_VIDEOS}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {videos.map((v) => (
          <div key={v.localId ?? v.key} className={`relative overflow-hidden rounded-xl bg-black ${compact ? 'h-16 w-16' : 'h-24 w-24'}`}>
            {v.url || v.preview ? (
              <video src={v.preview || v.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
            ) : null}
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg text-white/90">▶</span>
            {v.status === 'uploading' && (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-[0.65rem] text-white">
                <Spinner className="h-5 w-5" />
                {v.progress ? `${Math.round(v.progress * 100)}%` : ''}
              </span>
            )}
            {v.status === 'error' && (
              <button type="button" onClick={() => onRetry(v)} title={v.error} className="absolute inset-0 flex flex-col items-center justify-center bg-red-600/80 p-1 text-center text-[0.65rem] font-medium text-white">
                Failed
                <span className="mt-0.5 rounded-full bg-white px-2 py-0.5 text-red-700">Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRemove(v)}
              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-sm text-ink shadow"
              aria-label="Remove video"
            >
              ×
            </button>
          </div>
        ))}
        {videos.length < MAX_VIDEOS && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-wine/30 bg-white text-wine ${compact ? 'h-16 px-3 text-xs' : 'h-24 w-24 text-xs'}`}
          >
            <span className="text-lg">🎬</span>
            <span className="font-medium">Add video</span>
          </button>
        )}
      </div>
      {videos.some((v) => v.status === 'error') && (
        <p className="mt-1 text-xs text-red-700">{videos.find((v) => v.status === 'error').error}</p>
      )}
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple
        hidden
        onChange={(e) => {
          onAdd([...e.target.files].slice(0, MAX_VIDEOS - videos.length))
          e.target.value = ''
        }}
      />
    </section>
  )
}
