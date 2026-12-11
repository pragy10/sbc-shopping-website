import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { applyRule } from '../../functions/_lib/pricing.js'
import { TopBar } from './AdminApp.jsx'
import { Field, inputClass, Spinner, useToast } from './ui.jsx'

const blank = {
  code: '', name: '', shipping_charge: '', admin_note: '', public: 1,
  price_multiplier: '', price_drop_first: '', price_drop_last: '', price_digits: '',
}

// Live example of a code's price rule, e.g. "LC 1016020 → 1600".
function RulePreview({ f }) {
  const [sample, setSample] = useState('')
  const multiplier = Number(f.price_multiplier)
  if (!(multiplier > 0)) return <p className="text-xs text-muted">Leave "Multiply by" empty for codes without a price on the photo (like RS).</p>
  const rule = { multiplier, drop_first: Number(f.price_drop_first || 0), drop_last: Number(f.price_drop_last || 0) }
  const digits = sample.replace(/\D/g, '')
  const out = digits ? applyRule(rule, digits) : null
  return (
    <div className="rounded-xl bg-blush-50 p-3 text-sm">
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-xs text-muted">Try a code: {f.code.toUpperCase() || 'XX'}</span>
        <input value={sample} onChange={(e) => setSample(e.target.value)} inputMode="numeric" placeholder="digits on photo" className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm" />
      </label>
      {out && (
        <div className="mt-2 text-xs text-ink/80">
          {out.steps.map((st, i) => <p key={i}>{st}</p>)}
        </div>
      )}
    </div>
  )
}

function CodeForm({ initial, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => {
    const v = { ...blank, ...initial, shipping_charge: initial?.shipping_charge ?? '' }
    for (const k of ['price_multiplier', 'price_drop_first', 'price_drop_last', 'price_digits']) v[k] = v[k] ?? ''
    return v
  })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const isEdit = Boolean(initial?.id)

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...f, public: Boolean(Number(f.public)) }
      if (isEdit) await api(`/api/admin/codes/${initial.id}`, { method: 'PUT', body })
      else await api('/api/admin/codes', { method: 'POST', body })
      toast(isEdit ? 'Code saved' : `Code ${f.code.toUpperCase()} added`)
      onSaved()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-wine-900/30" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-5 pb-safe"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEdit ? `Edit code ${initial.code}` : 'New code'}</h2>
          <button type="button" onClick={onClose} className="p-2 text-muted" aria-label="Close">✕</button>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <Field label="Code" required>
              <input value={f.code} onChange={set('code')} required maxLength={12} placeholder="LC" className={`${inputClass} uppercase`} autoFocus={!isEdit} />
            </Field>
            <Field label="Name" hint="Optional">
              <input value={f.name} onChange={set('name')} maxLength={60} placeholder="e.g. LC Collection" className={inputClass} />
            </Field>
          </div>
          <Field label="Shipping charge (₹)" required hint="0 = free shipping">
            <input value={f.shipping_charge} onChange={set('shipping_charge')} required inputMode="numeric" pattern="[0-9]*" placeholder="e.g. 80" className={inputClass} />
          </Field>
          <div className="space-y-3 rounded-2xl border border-line p-3">
            <p className="text-sm font-medium">Price on coded photos <span className="text-xs font-normal text-muted">(optional)</span></p>
            <p className="text-xs text-muted">Take the digits after the code, drop some from the start and end, then multiply.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Drop first">
                <input value={f.price_drop_first} onChange={set('price_drop_first')} inputMode="numeric" placeholder="0" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Drop last">
                <input value={f.price_drop_last} onChange={set('price_drop_last')} inputMode="numeric" placeholder="0" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Multiply by">
                <input value={f.price_multiplier} onChange={set('price_multiplier')} inputMode="decimal" placeholder="e.g. 2 or 3.5" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Usual digits" hint="for a warning">
                <input value={f.price_digits} onChange={set('price_digits')} inputMode="numeric" placeholder="any" className={`${inputClass} py-3`} />
              </Field>
            </div>
            <RulePreview f={f} />
          </div>
          <Field label="Private notes" hint="Only you see this">
            <textarea value={f.admin_note} onChange={set('admin_note')} rows={2} placeholder="Supplier name, contact, how to order from them…" className={inputClass} />
          </Field>
          <label className="flex items-center justify-between rounded-xl bg-white px-4 py-3.5">
            <span>
              <span className="block text-sm font-medium">Show this code to shoppers</span>
              <span className="block text-xs text-muted">Off: shoppers still see the shipping charge, but not the code</span>
            </span>
            <input
              type="checkbox"
              checked={Boolean(Number(f.public))}
              onChange={(e) => setF((x) => ({ ...x, public: e.target.checked ? 1 : 0 }))}
              className="h-6 w-6 accent-wine"
            />
          </label>
        </div>
        <button disabled={busy || !f.code.trim()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white disabled:opacity-50">
          {busy && <Spinner />} {isEdit ? 'Save' : 'Add code'}
        </button>
      </form>
    </div>
  )
}

export default function Codes() {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(null) // null | {} (new) | code

  const load = () => api('/api/admin/codes').then((d) => setList(d.codes)).catch((e) => toast(e.message, 'error'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  const remove = async (c) => {
    const msg = c.product_count
      ? `Delete code ${c.code}? Its ${c.product_count} products stay in the shop, just without a code.`
      : `Delete code ${c.code}?`
    if (!window.confirm(msg)) return
    await api(`/api/admin/codes/${c.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'))
    load()
  }

  return (
    <>
      <TopBar title="Codes" right={<button onClick={() => setEditing({})} className="rounded-full bg-wine px-4 py-2 text-sm font-medium text-white">+ New</button>} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <p className="mb-4 text-sm text-muted">
          Group jewellery by supplier code (LC, PC, DP…). Each code has its own shipping charge, which shoppers see on the product page and in their WhatsApp message. Codes with a price rule can be added in bulk from coded photos.
        </p>
        {!list ? (
          <div className="flex justify-center py-16 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center">
            <p className="font-serif text-xl text-wine-900">No codes yet</p>
            <button onClick={() => setEditing({})} className="mt-4 rounded-full bg-wine px-6 py-3 text-sm font-medium text-white">Add your first code</button>
          </div>
        ) : (
          <ul className="space-y-2">
            {list.map((c) => (
              <li key={c.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-gold-100 px-2.5 py-1 font-semibold text-gold">{c.code}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.name || `${c.code} code`}</p>
                    <p className="text-xs text-muted">
                      {c.shipping_charge === 0 ? 'Free shipping' : `${rupees(c.shipping_charge)} shipping`} · {c.product_count} products
                      {!c.public && ' · code hidden from shoppers'}
                    </p>
                    {c.price_multiplier != null && (
                      <p className="mt-0.5 text-xs text-gold">
                        Price:{' '}
                        {[
                          c.price_drop_first ? `drop first ${c.price_drop_first}` : '',
                          c.price_drop_last ? `drop last ${c.price_drop_last}` : '',
                          c.price_multiplier !== 1 ? `× ${c.price_multiplier}` : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || 'as printed'}
                      </p>
                    )}
                    {c.admin_note && <p className="mt-1 line-clamp-2 text-xs text-ink/70">📝 {c.admin_note}</p>}
                  </div>
                </div>
                <div className="mt-2 flex justify-end gap-1 text-sm">
                  <a href={`/admin/?code=${c.id}`} className="px-3 py-1.5 text-wine">Products</a>
                  <button onClick={() => setEditing(c)} className="px-3 py-1.5 text-wine">Edit</button>
                  <button onClick={() => remove(c)} className="px-3 py-1.5 text-red-600">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing && <CodeForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </>
  )
}
