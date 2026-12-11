import { useState } from 'react'
import { api } from '../lib/api.js'
import { Monogram } from '../components/Logo.jsx'
import { inputClass, Spinner } from './ui.jsx'

export default function Login({ onDone }) {
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/api/admin/login', { method: 'POST', body: { password } })
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-hero flex min-h-dvh items-center justify-center px-5">
      <form onSubmit={submit} className="animate-fade w-full max-w-sm rounded-3xl bg-white p-8 shadow-xl shadow-wine-900/10">
        <Monogram className="mx-auto h-16 w-16" />
        <h1 className="mt-4 text-center text-2xl font-semibold">Sai Beads Admin</h1>
        <p className="mt-1 text-center text-sm text-muted">You'll stay logged in on this phone.</p>
        <div className="relative mt-8">
          <input
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            autoFocus
          />
          <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-3 text-xs font-medium text-wine">
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          disabled={busy || !password}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white disabled:opacity-50"
        >
          {busy && <Spinner />} Log in
        </button>
      </form>
    </div>
  )
}
