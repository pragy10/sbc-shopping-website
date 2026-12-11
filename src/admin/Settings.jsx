import { useState } from 'react'
import { api } from '../lib/api.js'
import { TopBar } from './AdminApp.jsx'
import { Field, inputClass, Spinner, useToast } from './ui.jsx'

export default function Settings({ onLogout }) {
  const toast = useToast()
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const mismatch = f.again && f.next !== f.again

  const save = async (e) => {
    e.preventDefault()
    if (f.next !== f.again) return toast('The new passwords don’t match', 'error')
    setBusy(true)
    try {
      await api('/api/admin/password', { method: 'POST', body: { current: f.current, next: f.next } })
      setF({ current: '', next: '', again: '' })
      toast('Password changed')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {})
    onLogout()
  }

  const type = show ? 'text' : 'password'
  return (
    <>
      <TopBar back title="Settings" />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5">
        <form onSubmit={save} className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <h2 className="font-serif text-xl font-semibold text-wine-900">Change password</h2>
            <p className="mt-1 text-xs text-muted">This phone stays logged in. Any other phone or computer will need the new password.</p>
          </div>
          <Field label="Current password">
            <input type={type} value={f.current} onChange={set('current')} required autoComplete="current-password" className={inputClass} />
          </Field>
          <Field label="New password" hint="At least 8 characters">
            <input type={type} value={f.next} onChange={set('next')} required minLength={8} autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="New password again">
            <input type={type} value={f.again} onChange={set('again')} required autoComplete="new-password" className={inputClass} />
          </Field>
          {mismatch && <p className="-mt-2 text-xs text-red-600">The new passwords don't match yet</p>}
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-4 w-4 accent-wine" /> Show passwords
          </label>
          <button disabled={busy || mismatch || f.next.length < 8} className="flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white disabled:opacity-50">
            {busy && <Spinner />} Change password
          </button>
        </form>
        <button onClick={logout} className="w-full rounded-full border border-line bg-white py-3.5 text-sm text-ink">Log out of this phone</button>
      </div>
    </>
  )
}
