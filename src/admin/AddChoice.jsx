import { Navigate, useSearchParams } from 'react-router-dom'

// Adding products always goes to Coded photos now (every supplier photo has a code).
// Kept as a route so the Android share sheet (/add?shared=…) and old links still work.
export default function AddChoice() {
  const [params] = useSearchParams()
  const shared = params.get('shared')
  return <Navigate to={`/batch${shared ? `?shared=${shared}` : ''}`} replace />
}
