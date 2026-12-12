import { createContext, useCallback, useContext, useState } from 'react'

const ToastContext = createContext(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const show = useCallback((text, kind = 'ok') => {
    const id = Date.now()
    setToast({ id, text, kind })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 3200)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
          <div
            className={`animate-fade rounded-full px-5 py-3 text-sm font-medium text-white shadow-lg ${
              toast.kind === 'error' ? 'bg-red-600' : 'bg-wine-900'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export const Field = ({ label, hint, required, children }) => (
  <label className="block">
    <span className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-ink">
      <span>
        {label}
        {required && <span className="text-gold"> *</span>}
      </span>
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </span>
    {children}
  </label>
)

export const inputClass =
  'w-full rounded-xl border border-line bg-white px-4 py-3.5 text-base text-ink outline-none placeholder:text-muted/60 focus:border-wine focus:ring-2 focus:ring-wine/10'

export const STATUS = {
  active: { label: 'Visible', className: 'bg-blush-100 text-wine-900' },
  soldout: { label: 'Sold out', className: 'bg-amber-100 text-amber-900' },
  hidden: { label: 'Hidden', className: 'bg-ink/10 text-ink' },
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

